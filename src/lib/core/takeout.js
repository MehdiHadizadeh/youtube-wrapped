import { parseTakeoutDate } from "./dates.js";

export const CARD_START = '<div class="outer-cell';
const NAMED_ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'",
  nbsp: " ", ensp: " ", emsp: " ", thinsp: " ",
};

const HEADER_RE = /<p class="mdl-typography--title">([\s\S]*?)<\/p>/;
// The main cell's class ends in "body-1"; the empty right-aligned cell ends in "text-right".
const BODY_RE = /<div class="content-cell[^"]*mdl-typography--body-1">([\s\S]*?)<\/div>/;
const CAPTION_RE = /<div class="content-cell[^"]*mdl-typography--caption">([\s\S]*?)<\/div>/;
const LINK_RE = /<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g;
const BR_RE = /<br\s*\/?>/i;

const VIDEO_URL_RE = /^https?:\/\/(?:(?:www|m|music)\.)?youtube\.com\/(?:watch\?|shorts\/)|^https?:\/\/youtu\.be\//;
const POST_URL_RE = /^https?:\/\/(?:www\.)?youtube\.com\/post\//;

export const KINDS = ["video", "ad", "post", "other", "invalid"];

export function decodeEntities(text) {
  return text.replace(/&(#[xX][0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (match, code) => {
    if (code[0] !== "#") return NAMED_ENTITIES[code.toLowerCase()] ?? match;
    const point = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : match;
  });
}

// Titles and channel names keep their inner spacing, as in Takeout's own JSON.
function linkText(fragment) {
  return decodeEntities(fragment.replace(/<[^>]*>/g, "")).trim();
}

function toText(fragment) {
  return linkText(fragment).replace(/\s+/g, " ");
}

function parseCaption(captionHtml) {
  return captionHtml
    .split(/<b>/i)
    .slice(1)
    .map((section) => {
      const [label, body = ""] = section.split(/<\/b>/i);
      const values = body.split(BR_RE).map(toText).filter(Boolean);
      return { label: toText(label), values };
    });
}

function parseActivityControls(text) {
  const list = text.match(/:\s*(.+?)\.(?:\s|$)/);
  if (!list) return null;
  const controls = list[1].split(/\s*[,،]\s*/).filter(Boolean);
  return controls.length ? controls : null;
}

function classify(firstLink, isAd) {
  if (isAd) return "ad";
  if (!firstLink) return "other";
  if (VIDEO_URL_RE.test(firstLink.url)) return "video";
  if (POST_URL_RE.test(firstLink.url)) return "post";
  return "other";
}

/**
 * Parses one activity card. Classification uses URLs and markup, not the
 * account language, so non-English exports sort the same way.
 */
export function parseCard(cardHtml) {
  const body = cardHtml.match(BODY_RE);
  if (!body) return { kind: "invalid", reason: "markup", sample: toText(cardHtml).slice(0, 120) };

  const bodyHtml = body[1];
  const header = toText(cardHtml.match(HEADER_RE)?.[1] ?? "") || "YouTube";
  const links = [...bodyHtml.matchAll(LINK_RE)].map((m) => ({
    url: decodeEntities(m[1]),
    text: linkText(m[2]),
    index: m.index,
  }));
  const lines = bodyHtml.split(BR_RE).map(toText).filter(Boolean);

  let time = null;
  for (let i = lines.length - 1; i >= 0 && !time; i--) time = parseTakeoutDate(lines[i]);
  if (!time) return { kind: "invalid", reason: "date", sample: lines[lines.length - 1] ?? "" };

  const sections = parseCaption(cardHtml.match(CAPTION_RE)?.[1] ?? "");
  const captionText = sections.map((s) => `${s.label} ${s.values.join(" ")}`).join(" ");
  const isAd = /Google Ads/i.test(captionText);

  const [firstLink, ...otherLinks] = links;
  const kind = classify(firstLink, isAd);

  let title;
  if (firstLink) {
    const verb = toText(bodyHtml.slice(0, firstLink.index));
    title = verb ? `${verb} ${firstLink.text}` : firstLink.text;
  } else {
    title = lines[0];
  }

  const entry = { header, title };
  if (firstLink) entry.titleUrl = firstLink.url;
  if (otherLinks.length) entry.subtitles = otherLinks.map((l) => ({ name: l.text, url: l.url }));

  const middle = sections.slice(1, -1).flatMap((s) => s.values);
  if (middle.length) entry.details = middle.map((name) => ({ name }));

  entry.time = time;
  entry.products = sections[0]?.values.length ? sections[0].values : ["YouTube"];

  const reason = sections.length > 1 ? sections[sections.length - 1].values.join(" ") : "";
  entry.activityControls = parseActivityControls(reason) ?? ["YouTube watch history"];

  // Removed videos keep their URL as the link text and have no channel link.
  const removed = kind === "video" && firstLink.text === firstLink.url && otherLinks.length === 0;
  return { kind, removed, entry };
}

export function splitCards(html) {
  const parts = html.split(CARD_START);
  return parts.slice(1);
}

const nextTick = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Parses a whole watch-history.html, yielding to the event loop between chunks. */
export async function parseWatchHistory(html, { onProgress, chunkSize = 2000 } = {}) {
  const cards = splitCards(html);
  if (cards.length === 0) {
    throw new Error("No activity entries found. Upload watch-history.html from Google Takeout.");
  }

  const records = new Array(cards.length);
  for (let start = 0; start < cards.length; start += chunkSize) {
    const end = Math.min(start + chunkSize, cards.length);
    for (let i = start; i < end; i++) records[i] = parseCard(cards[i]);
    onProgress?.(end, cards.length);
    if (end < cards.length) await nextTick();
  }
  return records;
}

/** Applies the export filters and returns the entries plus a count per kind. */
export function selectEntries(records, { includeAds = false, includeRemoved = true, includeOther = false } = {}) {
  const counts = { total: records.length, video: 0, removed: 0, ad: 0, post: 0, other: 0, invalid: 0 };
  const entries = [];
  const invalidSamples = [];

  for (const record of records) {
    counts[record.kind]++;
    if (record.removed) counts.removed++;

    if (record.kind === "invalid") {
      if (invalidSamples.length < 5) invalidSamples.push(record.sample);
      continue;
    }
    const keep =
      (record.kind === "video" && (includeRemoved || !record.removed)) ||
      (record.kind === "ad" && includeAds) ||
      ((record.kind === "post" || record.kind === "other") && includeOther);
    if (keep) entries.push(record.entry);
  }

  let first = null;
  let last = null;
  for (const { time } of entries) {
    if (!first || time < first) first = time;
    if (!last || time > last) last = time;
  }

  return { entries, counts, range: first ? { first, last } : null, invalidSamples };
}
