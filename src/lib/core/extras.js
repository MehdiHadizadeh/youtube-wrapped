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
 * Viewer archetypes. Each rule scores how far a report goes past its threshold;
 * the highest score wins. The rule text is shown to the user as written here.
 */
export const ARCHETYPES = [
  {
    id: "night",
    name: "The 2 AM Scholar",
    rule: "At least 1 in 5 of your plays started between midnight and 05:00.",
    score: (r) => r.night.share / 0.2,
    facts: (r) => [`${pct(r.night.share)} of plays after midnight`, `${r.night.lateNights} nights still watching past 02:00`],
  },
  {
    id: "loyal",
    name: "The Loyalist",
    rule: "Your top creator took at least 12% of your plays.",
    score: (r) => (r.topChannels[0] ? r.topChannels[0].count / Math.max(1, liveCount(r)) : 0) / 0.12,
    facts: (r) => [`${pct(r.topChannels[0].count / Math.max(1, liveCount(r)))} of plays went to ${r.topChannels[0].name}`],
  },
  {
    id: "binge",
    name: "The Binge Pilot",
    rule: "At least 8 sittings of 20 or more videos with under 30 minutes between them.",
    score: (r) => r.sessions.binges / 8,
    facts: (r) => [`${r.sessions.binges} sittings of 20+ videos`, r.sessions.longest ? `Longest: ${r.sessions.longest.count} in a row` : null],
  },
  {
    id: "explorer",
    name: "The Explorer",
    rule: "Every second or third video came from a different creator (distinct creators at least 35% of plays).",
    score: (r) => (r.totals.channels / Math.max(1, liveCount(r))) / 0.35,
    facts: (r) => [`${r.totals.channels.toLocaleString("en-US")} different creators`, `${r.totals.newChannels.toLocaleString("en-US")} of them new this year`],
  },
  {
    id: "regular",
    name: "The Daily Regular",
    rule: "You watched something on at least 300 days of the year.",
    score: (r) => r.totals.activeDays / 300,
    facts: (r) => [`${r.totals.activeDays} active days`, r.streak ? `${r.streak.days}-day streak` : null],
  },
  {
    id: "scroller",
    name: "The Shorts Scroller",
    rule: "At least half your plays look like Shorts (3+ plays under 75 seconds apart, or #shorts).",
    score: (r) => (r.totals.shorts / Math.max(1, r.totals.videos)) / 0.5,
    facts: (r) => [`${pct(r.totals.shorts / Math.max(1, r.totals.videos))} of plays look like Shorts`],
  },
];

const FALLBACK = {
  id: "steady",
  name: "The Steady Viewer",
  rule: "No single habit stood out past its threshold, so you get the even-keeled one.",
  facts: (r) => [`${r.totals.activeDays} active days`, `${r.totals.channels.toLocaleString("en-US")} creators`],
};

// Regular plays (Shorts not counted), the base for "share of your videos".
function liveCount(r) {
  return r.totals.long ?? r.totals.videos - r.totals.removed;
}

function pct(x) {
  return `${Math.round(x * 100)}%`;
}

/** Picks the archetype for one year's report, with up to three facts and the rule. */
export function archetypeOf(report) {
  let best = null;
  for (const a of ARCHETYPES) {
    const s = a.score(report);
    if (s >= 1 && (!best || s > best.s)) best = { a, s };
  }
  const a = best?.a ?? FALLBACK;
  const facts = a.facts(report).filter(Boolean);
  // Pad with the strongest other signals so the verdict always shows three facts.
  const extra = [
    report.peak?.count ? `Peak: ${["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"][report.peak.weekday]} at ${String(report.peak.hour).padStart(2, "0")}:00` : null,
    report.streak ? `${report.streak.days}-day streak` : null,
    `${report.totals.channels.toLocaleString("en-US")} creators`,
  ].filter((f) => f && !facts.includes(f));
  while (facts.length < 3 && extra.length) facts.push(extra.shift());
  return { id: a.id, name: a.name, rule: a.rule, facts };
}
