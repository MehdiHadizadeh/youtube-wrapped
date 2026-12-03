/**
 * Channel picture relay for YouTube Wrapped.
 *
 * GET /v1/avatar/:channelId  ->  the channel's profile picture (image bytes)
 *
 * The browser only ever sends a public channel ID. This worker looks the picture up
 * with the YouTube Data API (the key stays here as a secret), fetches the image and
 * returns it with CORS headers so the app can draw it onto share cards. Responses are
 * cached at the edge, so a popular channel costs one API call per week. Nothing is
 * logged or stored beyond Cloudflare's cache.
 */

export interface Env {
  YOUTUBE_API_KEY?: string;
  ALLOWED_ORIGINS: string;
}

const CHANNEL_ID = /^UC[A-Za-z0-9_-]{22}$/;
const WEEK = 7 * 24 * 60 * 60;

function cors(origin: string | null, env: Env): Record<string, string> {
  const allowed = env.ALLOWED_ORIGINS.split(",").map((o) => o.trim());
  return origin && allowed.includes(origin)
    ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" }
    : {};
}

function fail(status: number, message: string, headers: Record<string, string>) {
  return new Response(message, { status, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

/** The picture from the YouTube Data API, or, without a key or quota, the channel page's og:image. */
async function pictureUrl(id: string, env: Env): Promise<string | null> {
  return (env.YOUTUBE_API_KEY && (await fromApi(id, env))) || (await fromPage(id));
}

async function fromPage(id: string): Promise<string | null> {
  const res = await fetch(`https://www.youtube.com/channel/${id}`, {
    headers: { "Accept-Language": "en", "User-Agent": "Mozilla/5.0 (compatible; youtube-wrapped-relay)" },
    cf: { cacheTtl: WEEK, cacheEverything: true },
  });
  if (!res.ok) return null;
  const html = await res.text();
  const m = html.match(/<meta property="og:image" content="(https:\/\/yt3\.[a-z.]+\/[^"]+)"/);
  return m ? m[1].replace(/=s\d+-/, "=s240-") : null;
}

async function fromApi(id: string, env: Env): Promise<string | null> {
  const api = new URL("https://www.googleapis.com/youtube/v3/channels");
  api.searchParams.set("part", "snippet");
  api.searchParams.set("id", id);
  api.searchParams.set("fields", "items(snippet/thumbnails)");
  api.searchParams.set("key", env.YOUTUBE_API_KEY ?? "");
  const res = await fetch(api.toString());
  if (!res.ok) return null;
  const data = (await res.json()) as { items?: { snippet?: { thumbnails?: Record<string, { url: string }> } }[] };
  const t = data.items?.[0]?.snippet?.thumbnails;
  return t?.medium?.url ?? t?.high?.url ?? t?.default?.url ?? null;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const origin = request.headers.get("Origin");
    const headers = cors(origin, env);
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...headers, "Access-Control-Allow-Methods": "GET", "Access-Control-Max-Age": "86400" } });
    if (request.method !== "GET") return fail(405, "Method not allowed", headers);

    const match = url.pathname.match(/^\/v1\/avatar\/([^/]+)$/);
    if (!match) return fail(404, "Not found", headers);
    const id = match[1];
    if (!CHANNEL_ID.test(id)) return fail(400, "Invalid channel id", headers);

    // Only the app's own pages may use the relay; image tags send no Origin, so the
    // Referer is checked as well.
    const referer = request.headers.get("Referer");
    const allowed = env.ALLOWED_ORIGINS.split(",").map((o) => o.trim());
    const fromApp = (origin && allowed.includes(origin)) || (referer && allowed.some((o) => referer.startsWith(o + "/")));
    if (!fromApp) return fail(403, "Forbidden", headers);

    const cache = caches.default;
    const cacheKey = new Request(`https://relay.cache/v1/avatar/${id}`);
    const cached = await cache.match(cacheKey);
    if (cached) return new Response(cached.body, { status: cached.status, headers: { ...Object.fromEntries(cached.headers), ...headers } });

    const src = await pictureUrl(id, env);
    // Only ever fetch from YouTube's own image hosts.
    if (!src || !/^https:\/\/(yt3\.ggpht\.com|yt3\.googleusercontent\.com|i\.ytimg\.com)\//.test(src)) return fail(404, "No picture", headers);
    const img = await fetch(src);
    if (!img.ok || !(img.headers.get("Content-Type") ?? "").startsWith("image/")) return fail(502, "Picture unavailable", headers);

    const response = new Response(img.body, {
      status: 200,
      headers: {
        "Content-Type": img.headers.get("Content-Type") ?? "image/jpeg",
        "Cache-Control": `public, max-age=${WEEK}, immutable`,
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
    return new Response(response.body, { status: 200, headers: { ...Object.fromEntries(response.headers), ...headers } });
  },
};
