// Fails the build if the shipped files reference any third-party origin.
// The privacy promise is that the page talks to no one; this keeps it true.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const DIST = "dist";
const ALLOWED = [
  "http://www.w3.org/", // SVG and XML namespaces
  "https://github.com/", // link to the source code
  "https://takeout.google.com/", // where users get their export (a link, never fetched)
  "https://svelte.dev/e/", // text inside Svelte's error messages, never requested
  "https://i.ytimg.com", // opt-in video thumbnails, loaded only when the viewer turns them on
  "https://mehdihadizadeh.github.io/youtube-wrapped/", // the site itself, for link previews
];
// The opt-in picture relay, from the build environment or a local .env file.
const relay =
  process.env.VITE_CHANNEL_RELAY ??
  (existsSync(".env") ? readFileSync(".env", "utf8").match(/^VITE_CHANNEL_RELAY=(.+)$/m)?.[1]?.trim() : undefined);
if (relay) ALLOWED.push(new URL(relay).origin);

const URL_RE = /\b(?:https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}[^\s"'`)<>]*/gi;

const offenders = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(html|js|css|svg|json)$/.test(name)) {
      for (const m of readFileSync(path, "utf8").matchAll(URL_RE)) {
        const url = m[0].startsWith("//") ? `https:${m[0]}` : m[0];
        if (!ALLOWED.some((a) => url.startsWith(a)) && !/youtube\.com|youtu\.be/.test(url)) offenders.push(`${path}: ${url}`);
      }
    }
  }
};
walk(DIST);
if (offenders.length) {
  console.error("External URLs found in the build:\n" + [...new Set(offenders)].join("\n"));
  process.exit(1);
}
console.log("No external origins in dist/.");
