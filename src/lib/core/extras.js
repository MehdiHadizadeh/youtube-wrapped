// Story helpers on top of analysis.js. Pure functions, no DOM.

// Takeout JSON escapes "=" as =, so raw file text needs both spellings.
const SEARCH_URL_RE = /youtube\.com\/results\?search_query(?:=|\\u003d)/;
const WATCH_URL_RE = /youtube\.com\/(?:watch\?|shorts\/)|youtu\.be\//;

/**
 * Decides what a Takeout file is from its content, not its (localized) name.
 * Returns "watch", "search", "subscriptions" or null.
 */
export function sniffFile(name, head) {
  const lower = name.toLowerCase();
  if (lower.endsWith(".csv")) {
    const header = head.slice(0, 300).split(/\r?\n/)[0] ?? "";
    return /channel id/i.test(header) && /channel url/i.test(header) ? "subscriptions" : null;
  }
  if (!/\.(html?|json)$/.test(lower)) return null;
  const sample = head.slice(0, 400_000);
  const watches = countMatches(sample, WATCH_URL_RE);
  const searches = countMatches(sample, SEARCH_URL_RE);
  if (!watches && !searches) return null;
  // Search history also carries ad views ("Watched … From Google Ads"), often far more of
  // them than searches; watch history never links to a search. Any search link decides it.
  return searches > 0 ? "search" : "watch";
}

function countMatches(text, re) {
  const g = new RegExp(re.source, "g");
  return (text.match(g) ?? []).length;
}

/** Year-by-year search facts from parsed search-history records. */
export function summariseSearches(records, yearOf) {
  const byYear = {};
  for (const r of records) {
    if (r.kind === "invalid" || !r.entry?.titleUrl || !SEARCH_URL_RE.test(r.entry.titleUrl)) continue;
    const t = Date.parse(r.entry.time);
    if (!Number.isFinite(t)) continue;
    const query = queryOf(r.entry);
    if (!query) continue;
    const year = yearOf(t);
    const y = (byYear[year] ??= { count: 0, first: null, counts: new Map() });
    y.count++;
    if (!y.first || t < y.first.t) y.first = { t, query };
    const key = query.toLowerCase();
    y.counts.set(key, { query, n: (y.counts.get(key)?.n ?? 0) + 1 });
  }
  const out = {};
  for (const [year, y] of Object.entries(byYear)) {
    const top = [...y.counts.values()].sort((a, b) => b.n - a.n)[0] ?? null;
    out[year] = { count: y.count, unique: y.counts.size, first: y.first, top: top && top.n > 1 ? top : null };
  }
  return out;
}

function queryOf(entry) {
  try {
    return new URL(entry.titleUrl).searchParams.get("search_query")?.trim() || null;
  } catch {
    return null;
  }
}

/**
 * Viewer archetypes. Each habit is scored from "typical" (0) to "extreme" (1) on the
 * regular videos you chose (Shorts and YouTube Music are measured separately), so no
 * single habit wins just because its raw number is large. The strongest habit names you;
 * two habits within 0.05 of each other make a pair ("Night Owl Loyalist"). The rule text
 * is shown to the viewer as written here.
 */
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const scale = (x, typical, extreme) => clamp01((x - typical) / (extreme - typical));
const pctOf = (x) => `${Math.round(x * 100)}%`;
const n = (x) => x.toLocaleString("en-US");
const DAY = 86400000;
const hm = (s) => { const m = s ? Math.round((s.end - s.start) / 60000) : 0; return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };

function signals(r) {
  const long = Math.max(1, r.totals.long ?? r.totals.videos - r.totals.removed);
  const days = Math.max(1, Math.round((r.end - r.start) / DAY) + 1);
  const weeks = Math.max(1, r.totals.activeDays / 7);
  const top1 = r.topChannels[0]?.count ?? 0;
  const top10 = r.topChannels.slice(0, 10).reduce((a, c) => a + c.count, 0);
  const wd = r.weekdays ?? [];
  const weekdaysTotal = wd.reduce((a, b) => a + b, 0) || 1;
  const repeats = (r.rewatched ?? []).reduce((a, v) => a + (v.count - 1), 0);
  return {
    long, days,
    night: r.night.share,
    top1: top1 / long,
    spread: 1 - top10 / long,
    binge: r.sessions.binges / weeks,
    regular: r.totals.activeDays / days,
    shorts: r.totals.videos ? r.shortsFeed.plays / r.totals.videos : 0,
    weekend: ((wd[5] ?? 0) + (wd[6] ?? 0)) / weekdaysTotal,
    rewatch: repeats / long,
    music: r.totals.videos ? r.totals.music / r.totals.videos : 0,
  };
}

export const ARCHETYPES = [
  {
    id: "night", name: "Night Owl", rule: "Scored on the share of your videos started between midnight and 05:00 (8% is typical, 35% is the top).",
    score: (s) => scale(s.night, 0.08, 0.35),
    line: (r) => `${pctOf(r.night.share)} of your videos started after midnight. ${r.night.lateNights} nights you were still up past 02:00.`,
  },
  {
    id: "loyal", name: "Loyalist", rule: "Scored on how much of your watching went to your number one creator (5% is typical, 25% is the top).",
    score: (s) => scale(s.top1, 0.05, 0.25),
    line: (r, s) => `${pctOf(s.top1)} of your videos went to ${r.topChannels[0]?.name}. They don't know you exist.`,
  },
  {
    id: "explorer", name: "Explorer", rule: "Scored on how much of your watching fell outside your top 10 creators (40% is typical, 85% is the top).",
    score: (s) => scale(s.spread, 0.4, 0.85),
    line: (r) => `${n(r.totals.channels)} different creators, ${n(r.totals.newChannels)} of them new.`,
  },
  {
    id: "binge", name: "Binge Pilot", rule: "Scored on sittings of two hours or more per active week (none is typical, one a week is the top).",
    score: (s) => scale(s.binge, 0, 1),
    line: (r) => `${n(r.sessions.binges)} sittings of two hours or more. The longest ran ${hm(r.sessions.longest)}.`,
  },
  {
    id: "regular", name: "Daily Regular", rule: "Scored on the share of days in your file with at least one play (50% is typical, 95% is the top).",
    score: (s) => scale(s.regular, 0.5, 0.95),
    line: (r) => `You showed up on ${n(r.totals.activeDays)} days${r.streak ? `, ${r.streak.days} of them in a row` : ""}.`,
  },
  {
    id: "scroller", name: "Shorts Scroller", rule: "Scored on the share of plays that look like Shorts (15% is typical, 70% is the top).",
    score: (s) => scale(s.shorts, 0.15, 0.7),
    line: (r) => `${n(r.shortsFeed.plays)} plays looked like Shorts. ${r.shortsFeed.longest ? `Your longest scroll: ${r.shortsFeed.longest.count} in a row.` : ""}`.trim(),
  },
  {
    id: "weekend", name: "Weekend Warrior", rule: "Scored on the share of your videos played on Saturday and Sunday (29% is typical, 50% is the top).",
    score: (s) => scale(s.weekend, 0.29, 0.5),
    line: (r, s) => `${pctOf(s.weekend)} of your watching happened on weekends.`,
  },
  {
    id: "rewatch", name: "Rewatcher", rule: "Scored on repeat plays of the same video (2% of your videos is typical, 12% is the top).",
    score: (s) => scale(s.rewatch, 0.02, 0.12),
    line: (r) => (r.rewatched[0] ? `You played one video ${r.rewatched[0].count} times. Comfort viewing counts.` : "You come back to the same videos."),
  },
  {
    id: "music", name: "Jukebox", rule: "Scored on the share of plays from YouTube Music (10% is typical, 50% is the top).",
    score: (s) => scale(s.music, 0.1, 0.5),
    line: (r) => `${n(r.totals.music)} plays came from YouTube Music.`,
  },
];

const PRIORITY = ["night", "loyal", "rewatch", "binge", "scroller", "explorer", "weekend", "music", "regular"];

/** Picks the archetype for a report: name, one quotable line, the rule, and three facts. */
export function archetypeOf(report) {
  const s = signals(report);
  if (s.long < 200 || report.totals.activeDays < 30) {
    return {
      id: "early", name: "Too Early to Tell", rule: "A genre needs at least 200 videos over 30 days.",
      line: `${n(report.totals.videos)} plays so far. Come back when the tape is longer.`, facts: [`${n(report.totals.activeDays)} active days`],
    };
  }
  const ranked = ARCHETYPES.map((a) => ({ a, v: a.score(s) }))
    .sort((x, y) => y.v - x.v || PRIORITY.indexOf(x.a.id) - PRIORITY.indexOf(y.a.id));
  const [first, second] = ranked;
  if (first.v <= 0) {
    return { id: "steady", name: "Steady Viewer", rule: "No habit stood out from typical viewing.", line: `${n(report.totals.activeDays)} days, ${n(report.totals.channels)} creators, no extremes.`, facts: [] };
  }
  const pair = second && second.v > 0 && first.v - second.v <= 0.05;
  const name = pair ? `${second.a.name} ${first.a.name}`.replace(/(\w+) \1/, "$1") : first.a.name;
  const facts = [first.a.line(report, s), pair ? second.a.line(report, s) : null, ...ranked.slice(pair ? 2 : 1, 4).filter((x) => x.v > 0).map((x) => x.a.line(report, s))]
    .filter(Boolean).slice(0, 3);
  return {
    id: first.a.id,
    name: `The ${name}`,
    rule: pair ? `${first.a.rule} Close second: ${second.a.rule}` : first.a.rule,
    line: first.a.line(report, s),
    facts,
    // The strongest habits on a 0 to 100 scale, so the story can show how the genre was picked.
    scores: ranked.slice(0, 4).filter((x) => x.v > 0).map((x) => ({ id: x.a.id, name: x.a.name, value: Math.round(x.v * 100) })),
  };
}
