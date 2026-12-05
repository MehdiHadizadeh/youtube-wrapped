// A synthetic demo tape: two years of made-up viewing in Takeout's JSON shape, so it
// runs through exactly the same pipeline as a real export. Every creator, title and ID
// here is invented. Seeded, so every visitor sees the same demo.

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

function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ID_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function idOf(rand: () => number, n: number) {
  let s = "";
  for (let i = 0; i < n; i++) s += ID_CHARS[Math.floor(rand() * ID_CHARS.length)];
  return s;
}

const CREATORS: { name: string; weight: number; topics: string[] }[] = [
  { name: "Orbit Lab", weight: 22, topics: ["Why the Moon is drifting away", "Building a telescope from scrap", "What happens inside a neutron star", "The quietest place in space"] },
  { name: "Mina Cooks", weight: 18, topics: ["Saffron rice, three ways", "Weeknight noodles in 15 minutes", "The only bread recipe you need", "Street food at home"] },
  { name: "Night Shift FC", weight: 16, topics: ["Match review: late winner", "Tactics board: the high press", "Top 10 goals of the month", "Transfer window, explained"] },
  { name: "Pixel Garden", weight: 12, topics: ["Pixel art for beginners", "Making a game in a weekend", "Retro sprites, modern tools", "Colour palettes that work"] },
  { name: "The Long Read", weight: 11, topics: ["How cities really grow", "The history of the paperback", "Inside a shipping container port", "Why maps lie"] },
  { name: "Low Tide Radio", weight: 10, topics: ["Lo-fi tapes for focus", "Rainy window mix", "Late train ambience", "Sunday morning vinyl"] },
  { name: "Byte Size", weight: 9, topics: ["Learn CSS grid in 20 minutes", "Git, finally explained", "Your first API", "Debugging like a detective"] },
  { name: "Field Notes", weight: 8, topics: ["Walking a 300km trail", "Wild camping in the rain", "Tiny cabin tour", "Mountain sunrise timelapse"] },
  { name: "Kiln & Clay", weight: 6, topics: ["Throwing a perfect bowl", "Glaze mistakes I made", "Studio tour"] },
  { name: "Tiny Engines", weight: 6, topics: ["Restoring a rusty moped", "Two-stroke basics", "Barn find rescue"] },
  { name: "Cartograph", weight: 5, topics: ["Every border has a story", "Islands that changed hands", "Strange time zones"] },
  { name: "Studio Sundays", weight: 5, topics: ["Painting with coffee", "Sketchbook tour", "Ten-minute portraits"] },
  { name: "Paper Planes Daily", weight: 4, topics: ["The record-breaking fold", "Gliders vs darts", "Indoor flight test"] },
  { name: "Quiet Corner", weight: 4, topics: ["Reading in a thunderstorm", "Library ambience", "Fireplace and pages"] },
  { name: "Late Bloom", weight: 3, topics: ["Learning piano at 30", "Six months of practice", "First recital"] },
];
const SHORTS_CREATORS = ["Quick Laughs", "60 Second Science", "Snack Clips", "Dog Reacts", "Kitchen Hacks Fast", "Goal Of The Day"];
const ADS = [
  "Meet the new phone", "Learn a language in 10 minutes a day", "Your next holiday starts here", "Pizza, delivered hot",
  "Stream every match live", "The running shoe that floats", "Bank with no fees", "Meal kits for busy weeks",
  "Build your website today", "Headphones that block the world", "Coffee, delivered monthly", "The game everyone is playing",
  "Insurance in five minutes", "Furniture that folds away", "Learn to code online", "A city break for two",
].map((a) => `Watched ${a}`);
const SEARCHES = ["lofi for studying", "how to make bread", "best goals 2026", "pixel art tutorial", "moon facts", "rainy mood", "css grid", "hiking boots review", "piano for beginners", "telescope for kids", "cheap camping gear", "neutron star size", "pottery wheel", "moped carburetor"];

function channel(name: string, rand: () => number, cache: Map<string, string>) {
  if (!cache.has(name)) cache.set(name, `https://www.youtube.com/channel/UC${idOf(rand, 22)}`);
  return { name, url: cache.get(name)! };
}

export function buildDemoTape(): { watch: Entry[]; search: Entry[] } {
  const rand = rng(20261205);
  const channels = new Map<string, string>();
  const videoIds = new Map<string, string>();
  const vid = (key: string) => {
    if (!videoIds.has(key)) videoIds.set(key, idOf(rand, 11));
    return videoIds.get(key)!;
  };
  const totalWeight = CREATORS.reduce((a, c) => a + c.weight, 0);
  const pickCreator = () => {
    let x = rand() * totalWeight;
    for (const c of CREATORS) if ((x -= c.weight) <= 0) return c;
    return CREATORS[0];
  };

  const watch: Entry[] = [];
  const search: Entry[] = [];
  const at = (d: Date) => d.toISOString();
  const long = (c: (typeof CREATORS)[number], t: Date, title?: string) => {
    // Each creator has dozens of episodes, so repeats stay rare unless chosen.
    const topic = title ?? `${c.topics[Math.floor(rand() * c.topics.length)]}${rand() < 0.85 ? ` (part ${1 + Math.floor(rand() * 30)})` : ""}`;
    watch.push({
      header: "YouTube", title: `Watched ${topic}`, titleUrl: `https://www.youtube.com/watch?v=${vid(c.name + topic)}`,
      subtitles: [channel(c.name, rand, channels)], time: at(t), products: ["YouTube"], activityControls: ["YouTube watch history"],
    });
    if (rand() < 0.22) {
      const ad = ADS[Math.floor(rand() * ADS.length)];
      watch.push({
        header: "YouTube", title: ad, titleUrl: `https://www.youtube.com/watch?v=${vid(ad)}`,
        details: [{ name: "From Google Ads" }], time: at(new Date(t.getTime() - 30_000)), products: ["YouTube"], activityControls: ["YouTube watch history"],
      });
    }
  };

  const start = new Date(2025, 0, 1);
  const end = new Date(2026, 10, 30);
  for (let day = new Date(start); day <= end; day.setDate(day.getDate() + 1)) {
    const month = day.getMonth();
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    const summer = month >= 5 && month <= 8 ? 0.15 : 0;
    // A 38-day streak in spring 2026 and a quiet trip in October 2025.
    const streak = day >= new Date(2026, 2, 3) && day <= new Date(2026, 3, 9);
    const away = day >= new Date(2025, 9, 6) && day <= new Date(2025, 9, 19);
    const active = streak || (!away && rand() < 0.62 + (weekend ? 0.15 : 0) + summer + (day.getFullYear() === 2026 ? 0.05 : 0));
    if (!active) continue;

    const evening = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 19 + Math.floor(rand() * 5), Math.floor(rand() * 60));
    let t = new Date(evening);
    const plays = 1 + Math.floor(rand() * rand() * (weekend ? 14 : 8));
    for (let i = 0; i < plays; i++) {
      long(pickCreator(), t);
      t = new Date(t.getTime() + (6 + rand() * 25) * 60_000);
    }
    // Friday nights run late.
    if (day.getDay() === 5 && rand() < 0.7) {
      let late = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 30 + Math.floor(rand() * 25));
      for (let i = 0; i < 2 + Math.floor(rand() * 5); i++) { long(pickCreator(), late); late = new Date(late.getTime() + (12 + rand() * 18) * 60_000); }
    }
    // Lunch-break plays.
    if (!weekend && rand() < 0.35) long(pickCreator(), new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12, 10 + Math.floor(rand() * 40)));
    // A Shorts scroll most days: plays seconds apart.
    if (rand() < 0.4) {
      let s = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 8 + Math.floor(rand() * 14), Math.floor(rand() * 60));
      const n = 5 + Math.floor(rand() * rand() * 30);
      for (let i = 0; i < n; i++) {
        const name = SHORTS_CREATORS[Math.floor(rand() * SHORTS_CREATORS.length)];
        const clip = `${name} #${1 + Math.floor(rand() * 2000)}`;
        watch.push({
          header: "YouTube", title: `Watched ${clip}`, titleUrl: `https://www.youtube.com/shorts/${vid(clip)}`,
          subtitles: [channel(name, rand, channels)], time: at(s), products: ["YouTube"], activityControls: ["YouTube watch history"],
        });
        s = new Date(s.getTime() + (12 + rand() * 40) * 1000);
      }
    }
    // A comfort video, replayed now and then.
    if (rand() < 0.02) long(CREATORS[5], new Date(day.getFullYear(), day.getMonth(), day.getDate(), 22, 45), "Rainy window mix");
    // Searches.
    if (rand() < 0.3) {
      const q = SEARCHES[Math.floor(rand() * SEARCHES.length)];
      search.push({
        header: "YouTube", title: `Searched for ${q}`, titleUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(q).replace(/%20/g, "+")}`,
        time: at(new Date(evening.getTime() - 5 * 60_000)), products: ["YouTube"], activityControls: ["YouTube search history"],
      });
    }
  }

  // One big Saturday binge in August 2026.
  let b = new Date(2026, 7, 15, 14, 5);
  for (let i = 0; i < 34; i++) { long(CREATORS[i % 3], b); b = new Date(b.getTime() + (8 + rand() * 14) * 60_000); }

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
