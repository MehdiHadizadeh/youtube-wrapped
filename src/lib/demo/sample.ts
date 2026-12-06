// The demo tape: a made-up viewer watching real, public videos (see catalog.json and
// scripts/build-demo-catalog.mjs), written in Takeout's JSON shape so it runs through
// exactly the same pipeline as a real export. No one's actual history is involved.
// Seeded, so every visitor sees the same demo.
import catalog from "./catalog.json" with { type: "json" };

type Entry = {
  header: string;
  title: string;
  titleUrl: string;
  subtitles?: { name: string; url: string }[];
  details?: { name: string }[];
  time: string;
  products: string[];
  activityControls: string[];
};
type Video = { id: string; title: string };
type Channel = { id: string; name: string; weight: number; videos: Video[] };

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ID_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const ADS = [
  "Meet the new phone", "Learn a language in 10 minutes a day", "Your next holiday starts here", "Pizza, delivered hot",
  "Stream every match live", "The running shoe that floats", "Bank with no fees", "Meal kits for busy weeks",
  "Build your website today", "Headphones that block the world", "Coffee, delivered monthly", "The game everyone is playing",
];
const SEARCHES = ["kurzgesagt black hole", "veritasium", "best phone 2026", "mark rober squirrel", "lofi girl", "how to make pasta", "linear algebra intuition", "nasa launch live", "slow motion", "why do planes fly", "tom scott", "real engineering", "food wishes bread", "cgp grey"];
const LOG = { products: ["YouTube"], activityControls: ["YouTube watch history"] };

export function buildDemoTape(): { watch: Entry[]; search: Entry[] } {
  const rand = rng(20261205);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rand() * xs.length)];
  const channels = catalog.channels as Channel[];
  const comfort = channels.find((c) => /lofi/i.test(c.name)) ?? channels[0];
  const comfortVideo = comfort.videos.find((v) => /rainy night/i.test(v.title)) ?? comfort.videos[0];
  const subtitle = (c: { id: string; name: string }) => [{ name: c.name, url: `https://www.youtube.com/channel/${c.id}` }];

  // Each year works through every channel's uploads in a shuffled order, so a video only
  // repeats once the catalog is used up. The favourite channel is the exception: its
  // uploads get rewatched, which is what makes it the favourite.
  const favourite = channels[0];
  // The one upload they keep going back to, so the favourite's most-played video is stable.
  const favouriteVideo = favourite.videos.find((v) => /neptune/i.test(v.title)) ?? favourite.videos[0];
  const late = new Set(channels.slice(-6, -1)); // first found in 2026, enough for the "new on your shelf" slide
  let queues = new Map<Channel, Video[]>();
  let rewatchedFavourite = 0;
  const shuffled = (xs: Video[]) => xs.map((v) => [rand(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  const refill = (y: number) => {
    rewatchedFavourite = 0;
    // A channel's yearly share of uploads follows its weight, so the shelf has a clear order.
    queues = new Map(channels.filter((c) => c !== comfort && (y >= 2026 || !late.has(c))).map((c) => [c, shuffled(c.videos).slice(0, 6 + c.weight * 4)]));
  };
  const nextVideo = (): [Channel, Video] => {
    if (!queues.get(favourite)?.length && rewatchedFavourite++ < 1) queues.set(favourite, shuffled(favourite.videos));
    let open = [...queues].filter(([, q]) => q.length);
    if (!open.length) {
      for (const c of queues.keys()) queues.set(c, shuffled(c.videos));
      open = [...queues];
    }
    let x = rand() * open.reduce((a, [c]) => a + c.weight, 0);
    for (const [c, q] of open) if ((x -= c.weight) <= 0) return [c, q.shift()!];
    const [c, q] = open[0];
    return [c, q.shift()!];
  };

  const watch: Entry[] = [];
  const search: Entry[] = [];
  const at = (d: Date) => d.toISOString();
  const play = (c: Channel, v: Video, t: Date) => {
    watch.push({ header: "YouTube", title: `Watched ${v.title}`, titleUrl: `https://www.youtube.com/watch?v=${v.id}`, subtitles: subtitle(c), time: at(t), ...LOG });
  };
  const long = (t: Date) => {
    const [c, v] = nextVideo();
    play(c, v, t);
    if (rand() < 0.2) {
      const ad = pick(ADS);
      const id = Array.from(ad.slice(0, 11).padEnd(11, "x"), (ch, i) => ID_CHARS[(ch.charCodeAt(0) * (i + 7)) % 64]).join("");
      watch.push({ header: "YouTube", title: `Watched ${ad}`, titleUrl: `https://www.youtube.com/watch?v=${id}`, details: [{ name: "From Google Ads" }], time: at(new Date(t.getTime() - 30_000)), ...LOG });
    }
  };
  const shortsPool = catalog.shorts.flatMap((c) => c.videos.map((v) => ({ c, v })));

  const start = new Date(2025, 0, 1);
  const end = new Date(2026, 10, 30);
  let year = 0;
  for (let day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) {
    if (day.getFullYear() !== year) { year = day.getFullYear(); refill(year); }
    const y = day.getFullYear(), m = day.getMonth(), d = day.getDate();
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    const summer = m >= 5 && m <= 8 ? 0.12 : 0;
    // A 38-day streak in spring 2026 and a quiet trip in October 2025.
    const streak = day >= new Date(2026, 2, 3) && day <= new Date(2026, 3, 9);
    const away = day >= new Date(2025, 9, 6) && day <= new Date(2025, 9, 19);
    const active = streak || (!away && rand() < 0.6 + (weekend ? 0.08 : 0) + summer + (y === 2026 ? 0.05 : 0));
    if (!active) continue;

    const evening = new Date(y, m, d, 19 + Math.floor(rand() * 5), Math.floor(rand() * 60));
    let t = new Date(evening);
    const plays = 1 + Math.floor(rand() * rand() * (weekend ? 6 : 4));
    for (let i = 0; i < plays; i++) { long(t); t = new Date(t.getTime() + (9 + rand() * 25) * 60_000); }
    // Late sittings: most Fridays and some weeknights run well past midnight.
    if (day.getDay() === 5 ? rand() < 0.7 : !weekend && rand() < 0.3) {
      let late = new Date(y, m, d + 1, 0, 10 + Math.floor(rand() * 40));
      for (let i = 0; i < 2 + Math.floor(rand() * 4); i++) { long(late); late = new Date(late.getTime() + (14 + rand() * 18) * 60_000); }
    }
    if (!weekend && rand() < 0.25) long(new Date(y, m, d, 12, 10 + Math.floor(rand() * 40)));
    // A Shorts scroll on many days: plays seconds apart. Takeout mostly logs Shorts as
    // plain watch links, so only some carry the /shorts/ path.
    if (rand() < 0.22) {
      let s = new Date(y, m, d, 8 + Math.floor(rand() * 14), Math.floor(rand() * 60));
      const n = 4 + Math.floor(rand() * rand() * 16);
      for (let i = 0; i < n; i++) {
        const { c, v } = pick(shortsPool);
        const url = rand() < 0.3 ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`;
        watch.push({ header: "YouTube", title: `Watched ${v.title}`, titleUrl: url, subtitles: subtitle(c), time: at(s), ...LOG });
        s = new Date(s.getTime() + (12 + rand() * 40) * 1000);
      }
    }
    // The comfort video, replayed late now and then.
    if (rand() < 0.035) play(comfort, comfortVideo, new Date(y, m, d, 23, 50));
    if (rand() < 0.02) play(favourite, favouriteVideo, new Date(y, m, d, 18, 20));
    if (rand() < 0.3) {
      const q = pick(SEARCHES);
      search.push({
        header: "YouTube", title: `Searched for ${q}`, titleUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(q).replace(/%20/g, "+")}`,
        time: at(new Date(evening.getTime() - 5 * 60_000)), products: ["YouTube"], activityControls: ["YouTube search history"],
      });
    }
  }

  // One big Saturday binge in August 2026.
  let b = new Date(2026, 7, 15, 14, 5);
  for (let i = 0; i < 26; i++) { long(b); b = new Date(b.getTime() + (8 + rand() * 12) * 60_000); }

  // Takeout lists newest first.
  const desc = (a: Entry, z: Entry) => (a.time < z.time ? 1 : -1);
  return { watch: watch.sort(desc), search: search.sort(desc) };
}

/** The demo as files, ready for the normal import path. */
export function demoFiles(): File[] {
  const { watch, search } = buildDemoTape();
  return [
    new File([JSON.stringify(watch)], "watch-history.json", { type: "application/json" }),
    new File([JSON.stringify(search)], "search-history.json", { type: "application/json" }),
  ];
}
