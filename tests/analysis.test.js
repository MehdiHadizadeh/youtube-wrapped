import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze, classifyEntry, videoId, scriptOf, bareTitle, makeCalendar } from "../src/lib/core/analysis.js";

const TZ = "Asia/Tehran";

function watch(id, time, { channel = "Chan", title = `Video ${id}`, ...rest } = {}) {
  const url = `https://www.youtube.com/watch?v=${id}`;
  const entry = { header: "YouTube", title: `Watched ${title}`, titleUrl: url, time, products: ["YouTube"], ...rest };
  if (channel) entry.subtitles = [{ name: channel, url: `https://www.youtube.com/channel/${channel}` }];
  return entry;
}

const records = (entries) => entries.map(classifyEntry);

test("classifyEntry matches the HTML parser's kinds", () => {
  assert.equal(classifyEntry(watch("a", "2025-01-01T00:00:00Z")).kind, "video");
  const removedUrl = "https://www.youtube.com/watch?v=gone";
  const removed = classifyEntry({ title: `Watched ${removedUrl}`, titleUrl: removedUrl, time: "2025-01-01T00:00:00Z" });
  assert.deepEqual([removed.kind, removed.removed], ["video", true]);
  const ad = classifyEntry({ ...watch("x", "2025-01-01T00:00:00Z", { channel: null }), details: [{ name: "From Google Ads" }] });
  assert.equal(ad.kind, "ad");
  assert.equal(classifyEntry({ title: "Viewed x", titleUrl: "https://www.youtube.com/post/Ug1", time: "2025-01-01T00:00:00Z" }).kind, "post");
  assert.equal(classifyEntry({ title: "Answered survey", time: "2025-01-01T00:00:00Z" }).kind, "other");
});

test("videoId reads watch, shorts and youtu.be links", () => {
  assert.equal(videoId("https://www.youtube.com/watch?v=abc_-1&t=3"), "abc_-1");
  assert.equal(videoId("https://www.youtube.com/shorts/XyZ"), "XyZ");
  assert.equal(videoId("https://youtu.be/q1"), "q1");
  assert.equal(videoId("https://www.youtube.com/post/Ug"), null);
});

test("scriptOf and bareTitle", () => {
  assert.equal(scriptOf("ویدیوی نمونه HD"), "arabic");
  assert.equal(scriptOf("Tom & Jerry ۲"), "latin");
  assert.equal(scriptOf("🔥 123"), "other");
  assert.equal(bareTitle({ title: "Watched Tom & Jerry", titleUrl: "u" }), "Tom & Jerry");
});

test("makeCalendar gives Tehran local time and Persian year/month", () => {
  const cal = makeCalendar({ timeZone: TZ, calendar: "persian" });
  // 2025-11-17 19:01:25 UTC is 22:31:25 on 26 Aban 1404 in Tehran (Monday).
  const l = cal.local(Date.parse("2025-11-17T19:01:25Z"));
  assert.deepEqual([l.year, l.month, l.hour, l.minute, l.weekday], [1404, 8, 22, 31, 0]);
  const g = makeCalendar({ timeZone: "UTC" }).local(Date.parse("2025-03-20T23:59:00Z"));
  assert.deepEqual([g.year, g.month, g.hour], [2025, 3, 23]);
  // Nowruz 1404 is 2025-03-21 in Tehran.
  assert.equal(cal.local(Date.parse("2025-03-20T21:00:00Z")).year, 1404);
  assert.equal(cal.local(Date.parse("2025-03-20T20:00:00Z")).year, 1403);
});

test("rapid runs of three or more count as Shorts; tagged titles too", () => {
  const base = Date.parse("2025-06-01T10:00:00Z");
  const at = (s) => new Date(base + s * 1000).toISOString();
  const report = analyze(records([
    watch("a", at(0)), watch("b", at(30)), watch("c", at(70)), // run of 3
    watch("d", at(3600)), watch("e", at(3640)), // run of 2: not Shorts
    watch("f", at(9000), { title: "Funny #shorts" }),
  ]), { timeZone: "UTC" });
  assert.equal(report.all.totals.shorts, 4);
});

test("sessions split on 30 minute gaps; night watches belong to the evening before", () => {
  const report = analyze(records([
    watch("a", "2025-06-01T20:00:00Z"),
    watch("b", "2025-06-01T20:25:00Z"),
    watch("c", "2025-06-01T23:30:00Z"),
    watch("d", "2025-06-02T01:30:00Z"),
  ]), { timeZone: "UTC" });
  const { sessions, night, rhythm, totals } = report.all;
  assert.equal(sessions.count, 3);
  assert.equal(sessions.longest.count, 2);
  assert.equal(night.count, 1);
  assert.equal(night.lateNights, 0);
  assert.equal(totals.activeDays, 1);
  // Last watch at 01:30 is 20.5 hours after 05:00.
  assert.equal(rhythm[0].last, 20.5 * 60);
});

test("analyze builds per-year reports with channels, rewatches and gaps", () => {
  const report = analyze(records([
    watch("a", "2024-01-01T12:00:00Z", { channel: "Old" }),
    ...Array.from({ length: 20 }, (_, i) => watch(`o${i}`, `2024-02-${String(i + 1).padStart(2, "0")}T12:00:00Z`, { channel: "Old" })),
    watch("r", "2025-05-01T12:00:00Z", { channel: "New" }),
    watch("r", "2025-05-02T12:00:00Z", { channel: "New" }),
  ]), { timeZone: "UTC" });
  assert.deepEqual(report.years, [2025, 2024]);
  const y25 = report.perYear[2025];
  assert.equal(y25.totals.videos, 2);
  assert.equal(y25.totals.unique, 1);
  assert.deepEqual(y25.rewatched.map((r) => [r.id, r.count]), [["r", 2]]);
  assert.deepEqual(y25.discoveries.map((c) => c.name), ["New"]);
  assert.equal(y25.volume.length, 12);
  assert.deepEqual(report.all.ghosts.map((c) => c.name), ["Old"]);
  assert.ok(report.all.gaps[0].days > 400);
});

test("analyze returns null without usable entries", () => {
  assert.equal(analyze([], { timeZone: "UTC" }), null);
});
