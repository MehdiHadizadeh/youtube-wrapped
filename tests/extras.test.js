import { test } from "node:test";
import assert from "node:assert/strict";
import { sniffFile, summariseSearches, archetypeOf } from "../src/lib/core/extras.js";
import { analyze, classifyEntry } from "../src/lib/core/analysis.js";

test("sniffFile identifies files by content, not name", () => {
  const watch = '<div class="outer-cell"><a href="https://www.youtube.com/watch?v=a">x</a></div>';
  const search = '<a href="https://www.youtube.com/results?search_query=cats">cats</a>'.repeat(3);
  assert.equal(sniffFile("Wiedergabeverlauf.html", watch), "watch");
  assert.equal(sniffFile("historial.html", search), "search");
  // Real search exports are mostly ad views; one search link still marks the file.
  assert.equal(sniffFile("search-history.html", watch.repeat(20) + search), "search");
  assert.equal(sniffFile("abos.csv", "Channel Id,Channel Url,Channel Title\nUC1,u,t"), "subscriptions");
  assert.equal(sniffFile("notes.html", "<p>hello</p>"), null);
  assert.equal(sniffFile("clip.mp4", watch), null);
});

test("summariseSearches counts per year, finds first and most repeated", () => {
  const s = (q, time) => ({ kind: "other", entry: { title: `Searched for ${q}`, titleUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`, time } });
  const out = summariseSearches(
    [s("lofi", "2026-01-02T10:00:00Z"), s("Lofi", "2026-03-01T10:00:00Z"), s("tea", "2026-01-01T09:00:00Z"), s("x", "2025-05-01T00:00:00Z")],
    (t) => new Date(t).getUTCFullYear(),
  );
  assert.equal(out[2026].count, 3);
  assert.equal(out[2026].first.query, "tea");
  assert.equal(out[2026].top.n, 2);
  assert.equal(out[2025].top, null);
});

function watch(id, time, channel) {
  const url = `https://www.youtube.com/watch?v=${id}`;
  return classifyEntry({ header: "YouTube", title: `Watched V${id}`, titleUrl: url, time, subtitles: [{ name: channel, url: `https://www.youtube.com/channel/${channel}` }] });
}

test("streak, latest night and archetype come out of a year report", () => {
  const recs = [];
  // Three consecutive days, then a gap, all late at night UTC.
  for (const [i, day] of ["2026-02-01", "2026-02-02", "2026-02-03", "2026-02-10"].entries()) {
    recs.push(watch(`n${i}`, `${day}T01:30:00Z`, `Owl${i}`));
    recs.push(watch(`m${i}`, `${day}T02:45:00Z`, `Owl${i}`));
  }
  const a = analyze(recs, { timeZone: "UTC" });
  const r = a.perYear[2026];
  // 01:30 and 02:45 count toward the previous viewing day (day starts 05:00).
  assert.equal(r.streak.days, 3);
  assert.equal(new Date(r.night.latest.t).toISOString(), "2026-02-01T02:45:00.000Z");
  assert.equal(r.peak.hour, 1);
  // Eight plays are too few for a verdict.
  assert.equal(archetypeOf(r).id, "early");
});

test("archetype scoring names the strongest habit and explains it", () => {
  const recs = [];
  // 60 days, five plays a night between 01:00 and 02:20, spread over 20 creators, 30 min apart.
  for (let d = 0; d < 60; d++) for (let k = 0; k < 5; k++) {
    const t = new Date(Date.UTC(2026, 0, 1 + d, 1, k * 20));
    recs.push(watch(`v${d}_${k}`, t.toISOString(), `C${(d * 5 + k) % 20}`));
  }
  const r = analyze(recs, { timeZone: "UTC" }).perYear[2026];
  const arch = archetypeOf(r);
  assert.match(arch.name, /Night Owl/);
  assert.match(arch.line, /after midnight/);
  assert.ok(arch.facts.length >= 1 && arch.facts.length <= 3);
});

test("Shorts scrolling stays out of sittings and rankings, and feeds the daily grid", () => {
  const recs = [];
  // 30 rapid plays 20 seconds apart from a Shorts creator: a feed scroll.
  for (let i = 0; i < 30; i++) recs.push(watch(`s${i}`, new Date(Date.UTC(2026, 2, 1, 12, 0, i * 20)).toISOString(), "FeedGuy"));
  // Four long videos from a chosen creator, 20 minutes apart.
  for (let i = 0; i < 4; i++) recs.push(watch(`l${i}`, new Date(Date.UTC(2026, 2, 2, 12, i * 20)).toISOString(), "Chosen"));
  const r = analyze(recs, { timeZone: "UTC" }).perYear[2026];
  assert.equal(r.shortsFeed.plays, 30);
  assert.equal(r.shortsFeed.longest.count, 30);
  assert.equal(r.sessions.longest.count, 4);
  assert.equal(r.topChannels[0].name, "Chosen");
  assert.equal(r.totals.channels, 2);
  assert.deepEqual(r.daily.map(([, n]) => n), [30, 4]);
  assert.equal(r.busiestDay.count, 30);
});

test("fast skipping is not Shorts before Shorts existed", () => {
  const recs = [];
  // 2019: a tutorial playlist clicked through seconds apart.
  for (let i = 0; i < 12; i++) recs.push(watch(`p${i}`, new Date(Date.UTC(2019, 4, 1, 10, 0, i * 8)).toISOString(), "Tutorials"));
  const a = analyze(recs, { timeZone: "UTC" });
  assert.equal(a.perYear[2019].shortsFeed.plays, 0);
});

test("a quick play right before a Short counts as a Short, a long one after it does not", () => {
  const t0 = Date.UTC(2026, 3, 1, 20);
  const at = (s) => new Date(t0 + s * 1000).toISOString();
  const recs = [
    watch("aaaaaaaaaaa", at(0), "Mixed"),
    classifyEntry({ header: "YouTube", title: "Watched Goal of the week #shorts", titleUrl: "https://www.youtube.com/watch?v=bbbbbbbbbbb", time: at(60), subtitles: [{ name: "Mixed", url: "https://www.youtube.com/channel/Mixed" }] }),
    watch("ccccccccccc", at(120), "Mixed"),
    watch("ddddddddddd", at(2000), "Other"),
  ];
  const r = analyze(recs, { timeZone: "UTC" }).perYear[2026];
  // The first play lasted a minute and led into the Short; the third ran 31 minutes.
  assert.equal(r.shortsFeed.plays, 2);
  assert.equal(r.shortsFeed.certain, 1);
});

test("the longest sitting is the longest stretch of time, not the most plays", () => {
  const recs = [];
  // A burst: 12 plays two minutes apart (22 minutes).
  for (let i = 0; i < 12; i++) recs.push(watch(`b${i}`.padEnd(11, "x"), new Date(Date.UTC(2026, 4, 1, 12, i * 2)).toISOString(), `Burst${i}`));
  // An evening: 5 plays 25 minutes apart (100 minutes).
  for (let i = 0; i < 5; i++) recs.push(watch(`e${i}`.padEnd(11, "y"), new Date(Date.UTC(2026, 4, 2, 19, 0) + i * 25 * 60000).toISOString(), "Evening"));
  const r = analyze(recs, { timeZone: "UTC" }).perYear[2026];
  assert.equal(r.sessions.longest.count, 5);
  assert.equal(r.sessions.binges, 0);
});
