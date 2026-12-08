import { test } from "node:test";
import assert from "node:assert/strict";
import { parseWatchHistory } from "../src/lib/core/takeout.js";
import { classifyEntry } from "../src/lib/core/analysis.js";
import { htmlRecords, jsonRecords, dedupe } from "../src/lib/core/stream.js";

function card(i) {
  return (
    '<div class="outer-cell mdl-cell mdl-cell--12-col mdl-shadow--2dp"><div class="mdl-grid">' +
    '<div class="header-cell mdl-cell mdl-cell--12-col"><p class="mdl-typography--title">YouTube<br></p></div>' +
    `<div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1">Watched&nbsp;<a href="https://www.youtube.com/watch?v=v${i}">ویدیو ${i} &amp; more</a><br>` +
    `<a href="https://www.youtube.com/channel/UC${i % 3}">Channel ${i % 3}</a><br>Mar ${1 + (i % 27)}, 2025, 3:17:${10 + (i % 50)} AM GMT+03:30<br></div>` +
    '<div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1 mdl-typography--text-right"></div>' +
    '<div class="content-cell mdl-cell mdl-cell--12-col mdl-typography--caption"><b>Products:</b><br>&emsp;YouTube<br></div></div></div>'
  );
}

const HTML = `<html><head><title>History</title></head><body><div class="mdl-grid">${Array.from({ length: 40 }, (_, i) => card(i)).join("")}</div></body></html>`;

const ENTRIES = Array.from({ length: 40 }, (_, i) => ({
  header: "YouTube",
  title: `Watched "quoted" {braces} [brackets] \\ ${i}`,
  titleUrl: `https://www.youtube.com/watch?v=v${i}`,
  subtitles: [{ name: `Channel ${i % 3}`, url: `https://www.youtube.com/channel/UC${i % 3}` }],
  time: new Date(Date.UTC(2025, 2, 1 + (i % 27), 3, i % 60)).toISOString(),
}));
const JSON_TEXT = "﻿" + JSON.stringify(ENTRIES, null, 2);

async function* pieces(text, size) {
  for (let i = 0; i < text.length; i += size) yield text.slice(i, i + size);
}

async function collect(batches) {
  const out = [];
  for await (const b of batches) for (const r of b) out.push(r);
  return out;
}

test("htmlRecords matches the whole-file parser at any chunk size", async () => {
  const whole = await parseWatchHistory(HTML);
  for (const size of [1, 7, 23, 100, 997, HTML.length]) {
    assert.deepEqual(await collect(htmlRecords(pieces(HTML, size))), whole, `chunk size ${size}`);
  }
});

test("htmlRecords rejects a page without cards", async () => {
  await assert.rejects(collect(htmlRecords(pieces("<html><body>nothing</body></html>", 5))), /No activity entries/);
});

test("jsonRecords matches JSON.parse at any chunk size", async () => {
  const whole = ENTRIES.map(classifyEntry);
  for (const size of [1, 5, 64, 1000, JSON_TEXT.length]) {
    assert.deepEqual(await collect(jsonRecords(pieces(JSON_TEXT, size))), whole, `chunk size ${size}`);
  }
});

test("jsonRecords skips non-records and non-arrays", async () => {
  const mixed = JSON.stringify([1, "x", null, [2], { no: "time" }, ENTRIES[0], true]);
  assert.deepEqual(await collect(jsonRecords(pieces(mixed, 3))), [classifyEntry(ENTRIES[0])]);
  assert.deepEqual(await collect(jsonRecords(pieces('{"time":"x"}', 3))), []);
});

test("dedupe drops a play exported twice and keeps distinct plays at the same time", () => {
  const rec = (time, titleUrl) => ({ kind: "video", entry: { time, titleUrl } });
  const out = dedupe([rec("b", "1"), rec("a", "1"), rec("b", "1"), rec("b", "2"), { kind: "invalid" }, rec("a", "1")]);
  assert.deepEqual(
    out.map((r) => (r.kind === "invalid" ? "invalid" : `${r.entry.time}${r.entry.titleUrl}`)),
    ["a1", "b1", "b2", "invalid"],
  );
});
