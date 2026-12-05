import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDemoTape } from "../src/lib/demo/sample.ts";
import { analyze, classifyEntry } from "../src/lib/core/analysis.js";
import { sniffFile, archetypeOf } from "../src/lib/core/extras.js";
import catalog from "../src/lib/demo/catalog.json" with { type: "json" };

test("demo tape is deterministic, uses only catalog videos and runs through the real pipeline", () => {
  const a = buildDemoTape();
  const b = buildDemoTape();
  assert.equal(JSON.stringify(a.watch.slice(0, 50)), JSON.stringify(b.watch.slice(0, 50)));
  assert.equal(sniffFile("watch-history.json", JSON.stringify(a.watch.slice(0, 200))), "watch");
  assert.equal(sniffFile("search-history.json", JSON.stringify(a.search.slice(0, 200))), "search");
  // The tape is laid out in local time, as the app reads it in the browser's zone.
  const r = analyze(a.watch.map(classifyEntry), { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
  assert.deepEqual(r.years, [2026, 2025]);
  const y = r.perYear[2026];
  assert.ok(y.totals.long > 400);
  assert.ok(y.streak.days >= 30, "has a visible streak");
  assert.ok(y.shortsFeed.plays / y.totals.videos < 0.65, "Shorts don't swamp the demo");
  assert.ok(y.rewatched[0].count >= 3 && y.rewatched[0].count <= 30, "a believable rewatch");
  assert.equal(y.topChannels[0].name, catalog.channels[0].name);
  assert.equal(archetypeOf(y).id, "night");
  const known = new Set([...catalog.channels, ...catalog.shorts].flatMap((c) => c.videos.map((v) => v.id)));
  const plays = a.watch.filter((e) => !e.details);
  assert.ok(plays.every((e) => known.has(e.titleUrl.match(/(?:v=|shorts\/)([\w-]{11})/)[1])), "every play is a real catalog video");
});
