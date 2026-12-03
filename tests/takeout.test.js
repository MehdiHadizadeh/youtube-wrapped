import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCard, parseWatchHistory, selectEntries, decodeEntities } from "../src/lib/core/takeout.js";

const WHY =
  "<b>Why is this here?</b><br>&emsp;This activity was saved to your Google Account because the following settings were on:&nbsp;YouTube watch history.&nbsp;You can control these settings &nbsp;<a href=\"https://myaccount.google.com/activitycontrols\">here</a>.";

function card({ header = "YouTube", body, caption = `<b>Products:</b><br>&emsp;YouTube<br>${WHY}` }) {
  return (
    '<div class="outer-cell mdl-cell mdl-cell--12-col mdl-shadow--2dp"><div class="mdl-grid">' +
    `<div class="header-cell mdl-cell mdl-cell--12-col"><p class="mdl-typography--title">${header}<br></p></div>` +
    `<div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1">${body}</div>` +
    '<div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1 mdl-typography--text-right"></div>' +
    `<div class="content-cell mdl-cell mdl-cell--12-col mdl-typography--caption">${caption}</div></div></div>`
  );
}

const DATE = "Mar 14, 2025, 3:17:40 AM GMT+03:30";

const FIXTURES = {
  video: card({
    body: `Watched&nbsp;<a href="https://www.youtube.com/watch?v=abc&amp;t=1">Tom &amp; Jerry  &quot;Live&quot;</a><br><a href="https://www.youtube.com/channel/UC1">Some Channel</a><br>${DATE}<br>`,
  }),
  persianVideo: card({
    body: `Watched&nbsp;<a href="https://www.youtube.com/watch?v=fa1">ویدیوی نمونه | تماشا کنید</a><br><a href="https://www.youtube.com/channel/UC2">کانال نمونه</a><br>${DATE}<br>`,
  }),
  removed: card({
    body: `Watched&nbsp;<a href="https://www.youtube.com/watch?v=gone">https://www.youtube.com/watch?v=gone</a><br>${DATE}<br>`,
  }),
  music: card({
    header: "YouTube Music",
    body: `Watched&nbsp;<a href="https://music.youtube.com/watch?v=m1">Song</a><br><a href="https://www.youtube.com/channel/UC3">Artist - Topic</a><br>${DATE}<br>`,
  }),
  ad: card({
    body: `Watched&nbsp;<a href="https://www.youtube.com/watch?v=ad1">Promo.mp4</a><br>Watched at 6:43 PM<br>Mar 13, 2025, 10:13:40 PM GMT+03:30<br>`,
    caption:
      "<b>Products:</b><br>&emsp;YouTube<br><b>Details:</b><br>&emsp;From Google Ads<br>" +
      "<b>Why is this here?</b><br>&emsp;This activity was saved to your Google Account because the following settings were on:&nbsp;Web &amp; App Activity, YouTube watch history, YouTube search history.&nbsp;You can control these settings &nbsp;<a href=\"https://myaccount.google.com/activitycontrols\">here</a>.",
  }),
  post: card({
    body: `Viewed&nbsp;<a href="https://www.youtube.com/post/Ugkx1">پست نمونه، تماشا کنید</a><br><a href="https://www.youtube.com/channel/UC4">Creator</a><br>${DATE}<br>`,
  }),
  survey: card({ body: `Answered survey question<br>Question: Unknown question<br>Answer: Interested<br>${DATE}<br>` }),
  badDate: card({ body: `Watched&nbsp;<a href="https://www.youtube.com/watch?v=x">X</a><br>sometime last week<br>` }),
};

test("decodes entities used by Takeout", () => {
  assert.equal(decodeEntities("a&amp;b&quot;&#39;&lt;&gt;&nbsp;&emsp;&#x1F600;&bogus;"), 'a&b"\'<>  😀&bogus;');
});

test("watched video matches Takeout JSON shape", () => {
  const { kind, removed, entry } = parseCard(FIXTURES.video);
  assert.equal(kind, "video");
  assert.equal(removed, false);
  assert.deepEqual(entry, {
    header: "YouTube",
    title: 'Watched Tom & Jerry  "Live"',
    titleUrl: "https://www.youtube.com/watch?v=abc&t=1",
    subtitles: [{ name: "Some Channel", url: "https://www.youtube.com/channel/UC1" }],
    time: "2025-03-13T23:47:40.000Z",
    products: ["YouTube"],
    activityControls: ["YouTube watch history"],
  });
});

test("Persian title words do not change classification", () => {
  assert.equal(parseCard(FIXTURES.persianVideo).kind, "video");
  assert.equal(parseCard(FIXTURES.post).kind, "post");
});

test("removed video has URL title and no subtitles", () => {
  const { kind, removed, entry } = parseCard(FIXTURES.removed);
  assert.equal(kind, "video");
  assert.equal(removed, true);
  assert.equal(entry.title, "Watched https://www.youtube.com/watch?v=gone");
  assert.equal("subtitles" in entry, false);
});

test("YouTube Music keeps its header", () => {
  const { kind, entry } = parseCard(FIXTURES.music);
  assert.equal(kind, "video");
  assert.equal(entry.header, "YouTube Music");
});

test("ads carry details and all activity controls", () => {
  const { kind, entry } = parseCard(FIXTURES.ad);
  assert.equal(kind, "ad");
  assert.deepEqual(entry.details, [{ name: "From Google Ads" }]);
  assert.deepEqual(entry.activityControls, ["Web & App Activity", "YouTube watch history", "YouTube search history"]);
  assert.equal(entry.time, "2025-03-13T18:43:40.000Z");
});

test("activity without a link is classified as other", () => {
  const { kind, entry } = parseCard(FIXTURES.survey);
  assert.equal(kind, "other");
  assert.equal(entry.title, "Answered survey question");
  assert.equal("titleUrl" in entry, false);
});

test("unparseable date is reported, not guessed", () => {
  assert.deepEqual(parseCard(FIXTURES.badDate), { kind: "invalid", reason: "date", sample: "sometime last week" });
});

test("filters and counts", async () => {
  const html = "<html><body><div class=\"mdl-grid\">" + Object.values(FIXTURES).join("") + "</div></body></html>";
  const progress = [];
  const records = await parseWatchHistory(html, { chunkSize: 3, onProgress: (done, total) => progress.push([done, total]) });
  assert.deepEqual(progress, [[3, 8], [6, 8], [8, 8]]);

  const defaults = selectEntries(records);
  assert.deepEqual(defaults.counts, { total: 8, video: 4, removed: 1, ad: 1, post: 1, other: 1, invalid: 1 });
  assert.equal(defaults.entries.length, 4);
  assert.deepEqual(defaults.invalidSamples, ["sometime last week"]);

  assert.equal(selectEntries(records, { includeRemoved: false }).entries.length, 3);
  assert.equal(selectEntries(records, { includeAds: true, includeOther: true }).entries.length, 7);
  assert.deepEqual(selectEntries(records).range, { first: "2025-03-13T23:47:40.000Z", last: "2025-03-13T23:47:40.000Z" });
});

test("rejects files without activity cards", async () => {
  await assert.rejects(parseWatchHistory("<html><body>nothing</body></html>"), /No activity entries/);
});
