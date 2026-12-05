import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDemoTape } from "../src/lib/demo/sample.ts";
import { analyze, classifyEntry } from "../src/lib/core/analysis.js";
import { sniffFile } from "../src/lib/core/extras.js";

test("demo tape is synthetic, deterministic and runs through the real pipeline", () => {
  const a = buildDemoTape();
  const b = buildDemoTape();
  assert.equal(JSON.stringify(a.watch.slice(0, 50)), JSON.stringify(b.watch.slice(0, 50)));
  assert.equal(sniffFile("watch-history.json", JSON.stringify(a.watch.slice(0, 200))), "watch");
  assert.equal(sniffFile("search-history.json", JSON.stringify(a.search.slice(0, 200))), "search");
  const r = analyze(a.watch.map(classifyEntry), { timeZone: "UTC" });
  assert.deepEqual(r.years, [2026, 2025]);
  const y = r.perYear[2026];
  assert.ok(y.totals.videos > 1000);
  assert.ok(y.streak.days >= 30, "has a visible streak");
  assert.ok(y.shortsFeed.plays / y.totals.videos < 0.65, "Shorts don't swamp the demo");
  assert.ok(y.rewatched[0].count >= 3 && y.rewatched[0].count <= 30, "a believable rewatch");
  assert.equal(y.topChannels[0].name, "Orbit Lab");
});
