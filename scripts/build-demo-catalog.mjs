// Builds src/lib/demo/catalog.json: real, public videos from well-known channels, read
// from YouTube's public channel pages. The demo tape is a made-up viewer watching these real
// videos; no one's actual history is involved. Run: node scripts/build-demo-catalog.mjs
import { writeFileSync } from "node:fs";

const CHANNELS = [
  ["UCsXVk37bltHxD1rDPwtNM8Q", 8], // Kurzgesagt
  ["UCHnyfMqiRRG1u-2MsSQLbXA", 6], // Veritasium
  ["UCBJycsmduvYEL83R_U4JriQ", 6], // Marques Brownlee
  ["UCY1kMZp36IQSyNx_9h4mpCg", 5], // Mark Rober
  ["UCYO_jab_esuFRV4b17AJtAw", 5], // 3Blue1Brown
  ["UCsooa4yRKGN_zEE8iknghZA", 4], // TED-Ed
  ["UCLA_DiR1FfKNvjuUpBHmylQ", 3], // NASA
  ["UCBa659QWEk1AI4Tg--mrJ2A", 4], // Tom Scott
  ["UCXuqSBlHAE6Xw-yeJA0Tunw", 3], // Linus Tech Tips
  ["UC6107grRI4m0o2-emgoDnAA", 4], // SmarterEveryDay
  ["UChBEbMKI1eCcejTtmI32UEw", 4], // Joshua Weissman
  ["UCpVm7bg6pXKo1Pr6k5kxG9A", 2], // National Geographic
  ["UCUK0HBIBWgM2c4vsPhkYY4w", 3], // The Slow Mo Guys
  ["UCX6b17PVsYBQ0ip5gyeme-Q", 2], // CrashCourse
  ["UCUHW94eEFW7hkUMVaZz4eDg", 2], // minutephysics
  ["UCoxcjq-8xIDTYp3uz647V5A", 2], // Numberphile
  ["UC9-y-6csu5WGm29I7JiwpnA", 2], // Computerphile
  ["UC9RM-iSvTu1uPJb8X5yp3EQ", 3], // Wendover Productions
  ["UCR1IuLEqb6UEA_zQ81kwXfg", 2], // Real Engineering
  ["UC2C_jShtL725hvbm1arSV9w", 3], // CGP Grey
  ["UCgNg3vwj3xt7QOrcIDaHdFg", 2], // PolyMatter
  ["UCwmZiChSryoWQCZMIQezgTg", 2], // BBC Earth
  ["UCFhXFikryT4aFcLkLw2LBLA", 2], // NileRed
  ["UCRIZtPl9nb9RiXc9btSTQNw", 2], // Food Wishes
  ["UCSJ4gkVC6NrvII8umztf0Ow", 1], // Lofi Girl, the demo's comfort replay
];
// Channels whose Shorts fill the demo's feed scrolls.
const SHORTS = ["UCG5qGWdu8nIRZqJ_GgDwQ-w", "UCBJycsmduvYEL83R_U4JriQ", "UCY1kMZp36IQSyNx_9h4mpCg", "UCRijo3ddMTht_IHyNSNXpNQ", "UCq8DICunczvLuJJq414110A", "UCUK0HBIBWgM2c4vsPhkYY4w"];

// The demo is public, so it skips uploads about drugs, illness, death or violence.
const SENSITIVE = /weed|drug|cancer|dying|death|dead|ozempic|pregnan|suicide|kill|war|gun|shoot|blood|murder|crash/i;

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");

// The channel page lists ~30 recent uploads; RSS only 15. RSS still gives the clean name.
async function page(id, tab) {
  const res = await fetch(`https://www.youtube.com/channel/${id}/${tab}`, { headers: { "Accept-Language": "en" } });
  if (!res.ok) throw new Error(`${id}/${tab}: ${res.status}`);
  const html = await res.text();
  const json = html.match(/var ytInitialData = (\{.*?\});<\/script>/s)?.[1];
  if (!json) return [];
  const data = JSON.parse(json);
  const out = [];
  (function walk(o) {
    if (!o || typeof o !== "object") return;
    if (o.lockupViewModel?.contentId) {
      out.push({ id: o.lockupViewModel.contentId, title: o.lockupViewModel.metadata?.lockupMetadataViewModel?.title?.content });
      return;
    }
    if (o.shortsLockupViewModel) {
      const l = o.shortsLockupViewModel;
      out.push({ id: l.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId, title: l.overlayMetadata?.primaryText?.content });
      return;
    }
    for (const k in o) walk(o[k]);
  })(data);
  return out.filter((v) => v.id && v.title && !SENSITIVE.test(v.title));
}

async function feed(id) {
  const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`);
  if (!res.ok) throw new Error(`${id}: ${res.status}`);
  const xml = await res.text();
  const videos = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)]
    .filter(([, e]) => !/youtube\.com\/shorts\//.test(e))
    .map(([, e]) => ({ id: e.match(/<yt:videoId>([^<]+)</)[1], title: decode(e.match(/<title>([^<]+)<\/title>/)[1]) }));
  return { name: decode(xml.match(/<title>([^<]+)<\/title>/)[1]), videos };
}

const catalog = {
  note: "Real public videos from YouTube channel pages, used for the demo tape. Not anyone's watch history.",
  channels: (await Promise.all(CHANNELS.map(async ([id, weight]) => {
    const rss = await feed(id);
    const listed = await page(id, "videos");
    return { id, name: rss.name, weight, videos: listed.length ? listed : rss.videos };
  })))
    .filter((c) => c.videos.length),
  shorts: (await Promise.all(SHORTS.map(async (id) => ({ id, name: (await feed(id)).name, videos: (await page(id, "shorts")).slice(0, 20) }))))
    .filter((c) => c.videos.length),
};
writeFileSync("src/lib/demo/catalog.json", JSON.stringify(catalog, null, 1) + "\n");
console.log(catalog.channels.map((c) => `${c.name}: ${c.videos.length}`).join(", "));
console.log("shorts:", catalog.shorts.map((c) => `${c.name}: ${c.videos.length}`).join(", "));
