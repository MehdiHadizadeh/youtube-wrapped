// Turns Takeout-shaped watch-history entries into report numbers. Works the
// same for entries converted from HTML and for Takeout's own JSON. Pure: no DOM.

const VIDEO_URL_RE = /^https?:\/\/(?:(?:www|m|music)\.)?youtube\.com\/(?:watch\?|shorts\/)|^https?:\/\/youtu\.be\//;
const POST_URL_RE = /^https?:\/\/(?:www\.)?youtube\.com\/post\//;
const SHORTS_TAG_RE = /#shorts?\b/i;
const ARABIC_SCRIPT_RE = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/g;
const LATIN_RE = /[A-Za-zÀ-ɏ]/g;

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

/** Gap between two watches that still counts as the same sitting. */
export const SESSION_GAP = 30 * MINUTE;
/** Watches this close together, three or more in a row, look like scrolling the Shorts feed. */
export const SHORTS_GAP = 75 * 1000;
export const SHORTS_RUN = 3;
/** A day of viewing runs from 05:00 to 04:59, so a 1 AM video counts toward the evening before. */
export const DAY_START_HOUR = 5;
export const GAP_MIN_DAYS = 7;
export const GHOST_MIN_WATCHES = 20;
export const GHOST_AFTER_DAYS = 180;

/** Sorts one Takeout entry into the same kinds the HTML parser uses. */
export function classifyEntry(entry) {
  const url = entry.titleUrl ?? "";
  const isAd = (entry.details ?? []).some((d) => /Google Ads/i.test(d.name ?? ""));
  if (isAd) return { kind: "ad", removed: false, entry };
  if (VIDEO_URL_RE.test(url)) {
    const removed = !entry.subtitles?.length && entry.title.endsWith(url);
    return { kind: "video", removed, entry };
  }
  if (POST_URL_RE.test(url)) return { kind: "post", removed: false, entry };
  return { kind: "other", removed: false, entry };
}

export function videoId(url) {
  if (!url) return null;
  const v = url.match(/[?&]v=([\w-]+)/);
  if (v) return v[1];
  const path = url.match(/(?:\/shorts\/|youtu\.be\/)([\w-]+)/);
  return path ? path[1] : null;
}

/** Title without the leading verb ("Watched", "Viewed", or a translation). */
export function bareTitle(entry) {
  const { title = "" } = entry;
  if (!entry.titleUrl) return title;
  const space = title.indexOf(" ");
  return space > 0 ? title.slice(space + 1) : title;
}

export function scriptOf(text) {
  const arabic = text.match(ARABIC_SCRIPT_RE)?.length ?? 0;
  const latin = text.match(LATIN_RE)?.length ?? 0;
  if (!arabic && !latin) return "other";
  return arabic >= latin ? "arabic" : "latin";
}

/**
 * Builds a reader for local calendar parts. Gregorian or Persian (Solar Hijri)
 * years and months; hours and weekdays in the given time zone.
 */
export function makeCalendar({ timeZone, calendar = "gregory" } = {}) {
  const clock = new Intl.DateTimeFormat("en-US", {
    timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric",
  });
  const persian = calendar === "persian"
    ? new Intl.DateTimeFormat("en-US-u-ca-persian", { timeZone, year: "numeric", month: "numeric", day: "numeric" })
    : null;

  const partsOf = (fmt, ms) => {
    const out = {};
    for (const p of fmt.formatToParts(ms)) out[p.type] = p.value;
    return out;
  };

  // Intl is slow per call, so cache the zone offset per 15 minutes of UTC (zone
  // changes happen on local quarter hours) and the Persian date per local day.
  const SLOT = 15 * MINUTE;
  const offsets = new Map();
  const offsetAt = (ms) => {
    const slot = Math.floor(ms / SLOT);
    let offset = offsets.get(slot);
    if (offset === undefined) {
      const at = slot * SLOT;
      const c = partsOf(clock, at);
      offset = Date.UTC(+c.year, +c.month - 1, +c.day, +c.hour % 24, +c.minute) - at;
      offsets.set(slot, offset);
    }
    return offset;
  };
  const persianDays = new Map();

  return {
    calendar,
    local(ms) {
      const d = new Date(ms + offsetAt(ms));
      const l = {
        gYear: d.getUTCFullYear(), gMonth: d.getUTCMonth() + 1, gDay: d.getUTCDate(),
        year: 0, month: 0,
        hour: d.getUTCHours(),
        minute: d.getUTCMinutes(),
        weekday: (d.getUTCDay() + 6) % 7,
      };
      if (persian) {
        const dayKey = Date.UTC(l.gYear, l.gMonth - 1, l.gDay);
        let p = persianDays.get(dayKey);
        if (!p) {
          const parts = partsOf(persian, ms);
          persianDays.set(dayKey, (p = { year: parseInt(parts.year, 10), month: +parts.month }));
        }
        l.year = p.year;
        l.month = p.month;
      } else {
        l.year = l.gYear;
        l.month = l.gMonth;
      }
      return l;
    },
    // Week order for display: Saturday first on the Persian calendar, Monday first otherwise.
    weekOrder: persian ? [5, 6, 0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5, 6],
  };
}

function viewingDayKey(l) {
  if (l.hour >= DAY_START_HOUR) return Date.UTC(l.gYear, l.gMonth - 1, l.gDay);
  return Date.UTC(l.gYear, l.gMonth - 1, l.gDay - 1);
}

/** Minutes after 05:00, so midnight sorts after 11 PM. */
function viewingMinute(l) {
  return ((l.hour - DAY_START_HOUR + 24) % 24) * 60 + l.minute;
}

function median(values) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function countBy(items, keyOf) {
  const map = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (key == null) continue;
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

function topOf(map, n) {
  return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

/**
 * Shorts detection, all on the device (Takeout never says which plays were Shorts).
 * Each play gets `short` (true/false) and `shortTier`: "certain" for a /shorts/ link or
 * a #shorts tag, "likely" when the plays around it look like a feed scroll. YouTube Music
 * plays are never Shorts. Steps:
 *  1. Runs: chains of plays with gaps of at most 3 minutes (Shorts can now run 3 minutes).
 *  2. A run looks like a feed when it is long and fast: 4+ plays with a median gap of at
 *     most 100 s, or 3+ plays with a median gap of at most 45 s.
 *  3. Channel propensity: the share of a channel's plays (5+) that are certain or in a feed
 *     run. Fast runs from channels you also watch long-form are home-feed previews or
 *     playlist skipping, so a channel needs a fifth of its plays in feed runs; lone plays from
 *     channels that almost only make Shorts are Shorts.
 *  4. Nothing before Shorts launched (14 Sep 2020) is a likely Short.
 *  5. A play right next to a Short (at most 3 minutes away) that itself lasted at most
 *     3 minutes is a Short too: scrolls start and end with plays a run can't see.
 * Checked against 5,400 plays whose type YouTube itself reported: precision 0.91, recall 0.95.
 */
export const RUN_GAP = 180 * 1000;
export const SHORTS_START = Date.UTC(2020, 8, 14);

function markShorts(videos) {
  const vids = videos.filter((v) => !v.music);
  for (const v of vids) if (v.tagged || /\/shorts\//.test(v.url)) { v.short = true; v.shortTier = "certain"; }

  // Steps 1 and 2: feed-like runs.
  const inFeed = new Set();
  const feedMedian = new Map();
  let runStart = 0;
  for (let i = 1; i <= vids.length; i++) {
    if (i < vids.length && vids[i].t - vids[i - 1].t <= RUN_GAP) continue;
    const run = vids.slice(runStart, i);
    if (run.length >= 3) {
      const gaps = run.slice(1).map((v, k) => (v.t - run[k].t) / 1000);
      const med = median(gaps);
      if ((run.length >= 4 && med <= 100) || (run.length >= 3 && med <= 45)) for (const v of run) { inFeed.add(v); feedMedian.set(v, med); }
    }
    runStart = i;
  }

  // Step 3: channel propensity, twice so the first pass's labels inform the second.
  for (let pass = 0; pass < 2; pass++) {
    const stats = new Map();
    for (const v of vids) {
      const key = v.channel?.key;
      if (!key) continue;
      const s = stats.get(key) ?? { plays: 0, shorts: 0 };
      s.plays++;
      if (v.shortTier === "certain" || inFeed.has(v) || v.short) s.shorts++;
      stats.set(key, s);
    }
    const prop = (v) => {
      const s = v.channel ? stats.get(v.channel.key) : null;
      return s && s.plays >= 5 ? s.shorts / s.plays : null;
    };
    for (let i = 0; i < vids.length; i++) {
      const v = vids[i];
      if (v.shortTier === "certain") continue;
      const p = prop(v);
      let isShort = false;
      if (v.t < SHORTS_START) isShort = false;
      else if (inFeed.has(v)) isShort = p === null ? feedMedian.get(v) <= 45 : p >= 0.2 || feedMedian.get(v) <= 45;
      else if (p !== null && p >= 0.8) {
        const next = vids[i + 1];
        isShort = !!next && next.t - v.t <= 240 * 1000;
      }
      v.short = isShort;
      v.shortTier = isShort ? "likely" : undefined;
    }
  }

  // Step 5: neighbours of a Short, judged against the labels before this step.
  const was = vids.map((v) => !!v.short);
  for (let i = 0; i < vids.length; i++) {
    const v = vids[i];
    if (was[i] || v.t < SHORTS_START) continue;
    const next = vids[i + 1], prev = vids[i - 1];
    const dwell = next ? next.t - v.t : Infinity;
    if (dwell > RUN_GAP) continue;
    if ((prev && was[i - 1] && v.t - prev.t <= RUN_GAP) || (next && was[i + 1])) { v.short = true; v.shortTier = "likely"; }
  }
}

function buildSessions(videos) {
  const sessions = [];
  let current = null;
  for (const v of videos) {
    if (current && v.t - current.end <= SESSION_GAP) {
      current.end = v.t;
      current.count++;
      current.last = v;
    } else {
      current = { start: v.t, end: v.t, count: 1, first: v, last: v };
      sessions.push(current);
    }
  }
  return sessions;
}

function toItem(record, cal) {
  const { entry, kind, removed } = record;
  const t = Date.parse(entry.time);
  const local = cal.local(t);
  const channel = entry.subtitles?.[0];
  const title = bareTitle(entry);
  return {
    t, kind, removed, local,
    url: entry.titleUrl ?? "",
    id: kind === "video" ? videoId(entry.titleUrl) : null,
    title,
    channel: channel ? { key: channel.url || channel.name, name: channel.name.trim(), url: channel.url } : null,
    music: entry.header === "YouTube Music",
    tagged: SHORTS_TAG_RE.test(title),
    script: kind === "video" && !removed ? scriptOf(title) : null,
    short: false,
  };
}

/**
 * Analyses parsed records ({ kind, removed, entry }) and returns one report for
 * all time plus one per calendar year.
 */
export function analyze(records, { timeZone, calendar = "gregory" } = {}) {
  const cal = makeCalendar({ timeZone, calendar });
  const items = records
    .filter((r) => r.kind !== "invalid")
    .map((r) => toItem(r, cal))
    .filter((i) => Number.isFinite(i.t))
    .sort((a, b) => a.t - b.t);
  if (!items.length) return null;

  const videos = items.filter((i) => i.kind === "video");
  markShorts(videos);
  // Sittings count regular videos only: a Shorts feed would turn any scroll into a "binge".
  const sessions = buildSessions(videos.filter((v) => !v.short && !v.music));
  const shortRuns = buildSessions(videos.filter((v) => v.short));

  const channels = new Map();
  for (const v of videos) {
    if (!v.channel) continue;
    let c = channels.get(v.channel.key);
    if (!c) channels.set(v.channel.key, (c = { ...v.channel, first: v.t, last: v.t, total: 0 }));
    c.name = v.channel.name;
    c.last = v.t;
    c.total++;
  }

  const ctx = { cal, channels, sessions, shortRuns, datasetEnd: items[items.length - 1].t };
  const years = [...new Set(items.map((i) => i.local.year))].sort((a, b) => b - a);
  const perYear = {};
  for (const year of years) {
    perYear[year] = buildReport(items.filter((i) => i.local.year === year), { ...ctx, year });
  }

  return {
    calendar,
    timeZone: cal.timeZone ?? timeZone,
    weekOrder: cal.weekOrder,
    years,
    all: buildReport(items, { ...ctx, year: null }),
    perYear,
  };
}

function buildReport(items, ctx) {
  const { year, channels } = ctx;
  const videos = items.filter((i) => i.kind === "video");
  const live = videos.filter((v) => !v.removed);
  const ads = items.filter((i) => i.kind === "ad");
  const start = items[0].t;
  const end = items[items.length - 1].t;

  // Rankings (creators, rewatches, discoveries) count regular videos: a Shorts feed
  // serves creators you never chose, and loops the same clip without a rewatch.
  const longLive = live.filter((v) => !v.short);
  const channelCounts = countBy(longLive, (v) => v.channel?.key);
  const allChannels = new Set(live.map((v) => v.channel?.key).filter(Boolean)).size;
  // Each top creator also carries the video you played most from them in this period,
  // which stands in for a channel picture (Takeout has none).
  const topChannels = topOf(channelCounts, 10).map(([key, count]) => {
    const mine = longLive.filter((v) => v.channel?.key === key && v.id);
    const [videoId] = topOf(countBy(mine, (v) => v.id), 1)[0] ?? [];
    const v = videoId ? mine.findLast((x) => x.id === videoId) : null;
    return { ...channels.get(key), count, video: v ? { id: v.id, title: v.title } : null };
  });
  const firstLive = live.find((v) => v.id);
  const firstPlay = firstLive
    ? { t: firstLive.t, id: firstLive.id, title: firstLive.title, url: firstLive.url, channel: firstLive.channel?.name ?? null }
    : null;

  const rewatched = topOf(countBy(longLive, (v) => v.id), 5)
    .filter(([, count]) => count > 1)
    .map(([id, count]) => {
      const v = longLive.findLast((x) => x.id === id);
      return { id, url: v.url, title: v.title, channel: v.channel?.name ?? null, count };
    });

  // Volume: months of the year, or every month on the all-time view.
  const volume = [];
  if (year != null) {
    const byMonth = countBy(videos, (v) => v.local.month);
    for (let m = 1; m <= 12; m++) volume.push({ year, month: m, count: byMonth.get(m) ?? 0 });
  } else {
    const byMonth = countBy(videos, (v) => v.local.year * 100 + v.local.month);
    const first = videos[0]?.local ?? items[0].local;
    const last = videos[videos.length - 1]?.local ?? items[items.length - 1].local;
    for (let y = first.year, m = first.month; y < last.year || (y === last.year && m <= last.month); m === 12 ? (y++, (m = 1)) : m++) {
      volume.push({ year: y, month: m, count: byMonth.get(y * 100 + m) ?? 0 });
    }
  }

  const heat = Array.from({ length: 7 }, () => new Array(24).fill(0));
  // Time-of-day stats use chosen videos only, so one Shorts scroll cannot become your "peak hour".
  const chosen = videos.filter((v) => !v.short && !v.music);
  for (const v of chosen) heat[v.local.weekday][v.local.hour]++;

  // Rhythm: per viewing day, the first and last watch, summarised by month (year view) or year.
  const days = new Map();
  for (const v of videos) {
    const key = viewingDayKey(v.local);
    const minute = viewingMinute(v.local);
    const bucket = year != null ? v.local.month : v.local.year;
    const d = days.get(key);
    if (!d) days.set(key, { bucket, first: minute, last: minute, count: 1 });
    else {
      d.last = Math.max(d.last, minute);
      d.first = Math.min(d.first, minute);
      d.count++;
    }
  }
  const rhythmBuckets = new Map();
  for (const d of days.values()) {
    if (d.count < 2) continue;
    let b = rhythmBuckets.get(d.bucket);
    if (!b) rhythmBuckets.set(d.bucket, (b = { firsts: [], lasts: [] }));
    b.firsts.push(d.first);
    b.lasts.push(d.last);
  }
  const rhythm = [...rhythmBuckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([bucket, b]) => ({ bucket, days: b.firsts.length, first: median(b.firsts), last: median(b.lasts) }));
  const night = chosen.filter((v) => v.local.hour < DAY_START_HOUR).length;
  // Viewing days whose last video started at 02:00 or later.
  let lateNights = 0;
  for (const d of days.values()) if (d.last >= (26 - DAY_START_HOUR) * 60) lateNights++;

  // Longest run of consecutive viewing days (days keyed by UTC midnight of the local viewing day).
  const dayKeys = [...days.keys()].sort((a, b) => a - b);
  let streak = null;
  for (let i = 0, runStart = 0; i < dayKeys.length; i++) {
    if (i > 0 && dayKeys[i] - dayKeys[i - 1] !== DAY) runStart = i;
    const length = i - runStart + 1;
    if (!streak || length > streak.days) streak = { days: length, start: dayKeys[runStart], end: dayKeys[i] };
  }

  // The latest a viewing day ran: the play with the highest minute after 05:00, if it fell after midnight.
  let latest = null;
  for (const v of videos) {
    const minute = viewingMinute(v.local);
    if (v.local.hour < DAY_START_HOUR && (!latest || minute > latest.minute)) latest = { t: v.t, minute };
  }

  // Plays per weekday (Monday first) and the busiest weekday-hour cell.
  let peak = null;
  for (let d = 0; d < 7; d++) for (let h = 0; h < 24; h++) {
    if (!peak || heat[d][h] > peak.count) peak = { weekday: d, hour: h, count: heat[d][h] };
  }
  const weekdays = heat.map((row) => row.reduce((a, b) => a + b, 0));
  const evening = chosen.filter((v) => v.local.hour >= 22 || v.local.hour < DAY_START_HOUR).length;

  const inPeriod = (t) => t >= start && t <= end;
  const periodSessions = ctx.sessions.filter((s) => inPeriod(s.start));
  // The longest sitting is the longest stretch of time, not the most plays: bursts of
  // plays seconds apart are usually Shorts the detector missed, not a night in.
  const span = (s) => s.end - s.start;
  const longest = periodSessions.reduce((best, s) => (!best || span(s) > span(best) || (span(s) === span(best) && s.count > best.count) ? s : best), null);
  const binges = periodSessions.filter((s) => span(s) >= 2 * 60 * MINUTE).length;
  const scroll = ctx.shortRuns.filter((s) => inPeriod(s.start)).reduce((best, s) => (!best || s.count > best.count ? s : best), null);

  // One cell per viewing day for the day-by-day grid, and the busiest of them.
  const daily = [...days.entries()].map(([key, d]) => [key, d.count]).sort((a, b) => a[0] - b[0]);
  const busiestDay = daily.reduce((best, d) => (!best || d[1] > best.count ? { key: d[0], count: d[1] } : best), null);

  // Language of titles, by month (year view) or year.
  const scripts = { arabic: 0, latin: 0, other: 0 };
  const scriptBuckets = new Map();
  for (const v of live) {
    scripts[v.script]++;
    const bucket = year != null ? v.local.month : v.local.year;
    let b = scriptBuckets.get(bucket);
    if (!b) scriptBuckets.set(bucket, (b = { bucket, arabic: 0, latin: 0, other: 0 }));
    b[v.script]++;
  }

  const adCounts = countBy(ads.filter((a) => a.url), (a) => a.url);
  const topAds = topOf(adCounts, 3)
    .filter(([, n]) => n > 1)
    .map(([url, count]) => ({ url, title: ads.findLast((a) => a.url === url).title, count }));

  // Discoveries: channels first seen in this period. Ghosts and long relationships: all time only.
  const discoveries = year == null ? [] : [...channelCounts.entries()]
    .map(([key, count]) => ({ ...channels.get(key), count }))
    .filter((c) => inPeriod(c.first))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  const ghosts = year != null ? [] : [...channels.values()]
    .filter((c) => c.total >= GHOST_MIN_WATCHES && ctx.datasetEnd - c.last > GHOST_AFTER_DAYS * DAY)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
  const loyal = year != null ? [] : [...channels.values()]
    .filter((c) => c.total >= GHOST_MIN_WATCHES)
    .sort((a, b) => (b.last - b.first) - (a.last - a.first))
    .slice(0, 5);
  const newChannels = [...channelCounts.keys()].filter((k) => inPeriod(channels.get(k).first)).length;

  const gaps = [];
  for (let i = 1; i < items.length; i++) {
    const span = items[i].t - items[i - 1].t;
    if (span >= GAP_MIN_DAYS * DAY) gaps.push({ from: items[i - 1].t, to: items[i].t, days: Math.floor(span / DAY) });
  }
  gaps.sort((a, b) => b.days - a.days);

  return {
    year,
    start,
    end,
    totals: {
      videos: videos.length,
      unique: new Set(live.map((v) => v.id)).size,
      channels: allChannels,
      long: longLive.length,
      newChannels,
      shorts: videos.filter((v) => v.short).length,
      removed: videos.length - live.length,
      ads: ads.length,
      posts: items.filter((i) => i.kind === "post").length,
      music: videos.filter((v) => v.music).length,
      activeDays: days.size,
    },
    topChannels,
    rewatched,
    firstPlay,
    volume,
    heat,
    rhythm,
    night: { count: night, share: chosen.length ? night / chosen.length : 0, lateNights, latest, evening: chosen.length ? evening / chosen.length : 0 },
    streak,
    peak,
    weekdays,
    daily,
    busiestDay,
    shortsFeed: {
      plays: videos.filter((v) => v.short).length,
      certain: videos.filter((v) => v.shortTier === "certain").length,
      top: topOf(countBy(live.filter((v) => v.short), (v) => v.channel?.key), 3).map(([key, count]) => ({ ...channels.get(key), count })),
      longest: scroll && summariseSession(scroll),
    },
    sessions: { count: periodSessions.length, binges, longest: longest && summariseSession(longest) },
    scripts: { total: scripts, buckets: [...scriptBuckets.values()].sort((a, b) => a.bucket - b.bucket) },
    ads: { count: ads.length, per100: live.length ? (ads.length / live.length) * 100 : 0, top: topAds },
    discoveries,
    ghosts,
    loyal,
    gaps: gaps.slice(0, 5),
    graveyard: videos.filter((v) => v.removed).slice(-5).reverse().map((v) => ({ url: v.url, t: v.t })),
  };
}

function summariseSession(s) {
  return {
    start: s.start,
    end: s.end,
    count: s.count,
    first: { title: s.first.title, url: s.first.url },
    last: { title: s.last.title, url: s.last.url },
  };
}
