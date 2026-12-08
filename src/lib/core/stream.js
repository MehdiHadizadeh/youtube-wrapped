// Streaming readers for Takeout files: the text arrives in chunks and is never held whole,
// so the file size is limited by time, not by memory or the engine's string length.
import { CARD_START, parseCard } from "./takeout.js";
import { classifyEntry } from "./analysis.js";

/**
 * Parsed records from watch- or search-history.html, one batch per chunk of text.
 * Each batch is copied out of the chunk: a substring keeps its whole source string
 * alive, and the chunks together are the size of the file.
 */
export async function* htmlRecords(chunks) {
  let buf = "";
  let started = false;
  let count = 0;
  for await (const text of chunks) {
    buf += text;
    const last = buf.lastIndexOf(CARD_START);
    if (last < 0) {
      // Still in the page header: keep only a tail that could hold the start of a card.
      if (!started) buf = buf.slice(-CARD_START.length);
      continue;
    }
    // Everything before the last card start holds complete cards; the first part is the
    // page header (or empty, since buf starts at a card once started).
    const cards = buf.slice(0, last).split(CARD_START).slice(1);
    buf = buf.slice(last);
    started = true;
    if (cards.length) {
      count += cards.length;
      yield detach(cards.map(parseCard));
    }
  }
  if (started) {
    count++;
    yield detach([parseCard(buf.slice(CARD_START.length))]);
  }
  if (!count) throw new Error("No activity entries found. Upload watch-history.html from Google Takeout.");
}

/** Records from a Takeout JSON array, one batch per chunk of text. */
export async function* jsonRecords(chunks) {
  let batch = [];
  for await (const items of jsonArrayItems(chunks)) {
    for (const e of items) if (e && typeof e === "object" && typeof e.time === "string") batch.push(classifyEntry(e));
    yield batch;
    batch = [];
  }
}

/**
 * Items of a top-level JSON array, parsed one at a time and yielded in batches per chunk.
 * A file that is not an array yields nothing.
 */
export async function* jsonArrayItems(chunks) {
  let buf = "";
  let i = 0; // scan position in buf
  let start = -1; // start of the current item in buf, or -1 between items
  let depth = 0;
  let inString = false;
  let escaped = false;
  let began = false;
  for await (const text of chunks) {
    buf += text;
    const items = [];
    for (; i < buf.length; i++) {
      const c = buf.charCodeAt(i);
      if (!began) {
        if (c === 0x5b) { began = true; depth = 1; } // [
        else if (c !== 0xfeff && c !== 0x20 && c !== 0x0a && c !== 0x0d && c !== 0x09) return;
        continue;
      }
      if (inString) {
        if (escaped) escaped = false;
        else if (c === 0x5c) escaped = true; // backslash
        else if (c === 0x22) inString = false;
        continue;
      }
      if (c === 0x22) {
        if (depth === 1 && start < 0) start = i;
        inString = true;
      } else if (c === 0x7b || c === 0x5b) { // { [
        if (depth === 1) start = i;
        depth++;
      } else if (c === 0x7d || c === 0x5d) { // } ]
        depth--;
        if (depth === 0) {
          if (items.length) yield items;
          return;
        }
        if (depth === 1 && start >= 0) {
          items.push(JSON.parse(buf.slice(start, i + 1)));
          start = -1;
        }
      } else if (depth === 1 && start >= 0 && (c === 0x2c || c === 0x0a)) {
        start = -1; // end of a bare value (string, number) between items
      } else if (depth === 1 && start < 0 && c > 0x20 && c !== 0x2c) {
        start = i; // a number, true, false or null: not a record, skipped
      }
    }
    // Keep only the unfinished item.
    const keep = start >= 0 ? start : i;
    buf = buf.slice(keep);
    i -= keep;
    if (start >= 0) start = 0;
    if (items.length) yield items;
  }
}

/** Fresh strings that do not pin the chunk they were cut from. */
function detach(records) {
  return JSON.parse(JSON.stringify(records));
}

/**
 * The same play exported twice (split archives, or HTML plus JSON) counts once. Sorting by
 * time puts duplicates next to each other, so no key per play is kept.
 */
export function dedupe(records) {
  const invalid = records.filter((r) => r.kind === "invalid");
  const valid = records.filter((r) => r.kind !== "invalid");
  valid.sort((a, b) => (a.entry.time < b.entry.time ? -1 : a.entry.time > b.entry.time ? 1 : 0));
  const out = [];
  let time = null;
  let seen = new Set();
  for (const r of valid) {
    if (r.entry.time !== time) {
      time = r.entry.time;
      seen = new Set();
    }
    const key = r.entry.titleUrl ?? r.entry.title;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  for (const r of invalid) out.push(r);
  return out;
}
