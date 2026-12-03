/// <reference lib="webworker" />
// Reads a Takeout export (ZIP parts, .tgz, loose files) and analyses it. Runs off the
// main thread; nothing here touches the network.
import { ZipReader, BlobReader, TextWriter, configure } from "@zip.js/zip.js";
import { parseWatchHistory } from "../core/takeout.js";
import { analyze, classifyEntry } from "../core/analysis.js";
import { sniffFile, summariseSearches } from "../core/extras.js";
import type { WorkerIn, WorkerOut, Found } from "./types";

configure({ useWebWorkers: false });

const MAX_TEXT = 400 * 1024 * 1024;
const post = (m: WorkerOut) => (self as unknown as Worker).postMessage(m);

type Text = { name: string; text: string };
let watchRecords: any[] = [];
let searchRecords: any[] = [];
let subscriptions = 0;

function interesting(name: string) {
  return /\.(html?|json|csv)$/i.test(name) && !/__MACOSX\//.test(name);
}

async function* textsFromZip(file: File): AsyncGenerator<Text> {
  const reader = new ZipReader(new BlobReader(file));
  try {
    for (const entry of await reader.getEntries()) {
      if (entry.directory || !interesting(entry.filename) || entry.uncompressedSize > MAX_TEXT) continue;
      // Skip the big unrelated folders early: only YouTube files can carry history.
      if (!/youtube/i.test(entry.filename) && !/history|historial|verlauf|historique|تاریخچه/i.test(entry.filename)) continue;
      post({ type: "progress", stage: "read", label: entry.filename.split("/").pop() ?? "" });
      const text = await entry.getData!(new TextWriter());
      yield { name: entry.filename, text };
    }
  } finally {
    await reader.close();
  }
}

/** Minimal streaming tar reader over a gzip stream; keeps only interesting text files. */
async function* textsFromTgz(file: File): AsyncGenerator<Text> {
  const stream = file.stream().pipeThrough(new DecompressionStream("gzip"));
  const reader = stream.getReader();
  let buf = new Uint8Array(0);
  const need = async (n: number) => {
    while (buf.length < n) {
      const { value, done } = await reader.read();
      if (done) return false;
      const next = new Uint8Array(buf.length + value.length);
      next.set(buf);
      next.set(value, buf.length);
      buf = next;
    }
    return true;
  };
  const dec = new TextDecoder();
  let longName: string | null = null;
  while (await need(512)) {
    const header = buf.subarray(0, 512);
    if (header.every((b) => b === 0)) break;
    const str = (a: number, l: number) => dec.decode(header.subarray(a, a + l)).replace(/\0.*$/s, "");
    const size = parseInt(str(124, 12).trim() || "0", 8);
    const type = str(156, 1);
    let name = longName ?? (str(345, 155) ? `${str(345, 155)}/${str(0, 100)}` : str(0, 100));
    longName = null;
    const padded = Math.ceil(size / 512) * 512;
    buf = buf.slice(512);
    const keep = type === "L" || ((type === "0" || type === "") && interesting(name) && size <= MAX_TEXT);
    if (keep) {
      await need(size);
      const body = dec.decode(buf.subarray(0, size));
      if (type === "L") longName = body.replace(/\0.*$/s, "");
      else {
        post({ type: "progress", stage: "read", label: name.split("/").pop() ?? "" });
        yield { name, text: body };
      }
    }
    // Skip the (padded) body without holding it all.
    let skip = padded;
    while (skip > 0) {
      if (buf.length === 0 && !(await need(1))) return;
      const n = Math.min(skip, buf.length);
      buf = buf.slice(n);
      skip -= n;
    }
  }
}

async function* textsFrom(files: File[]): AsyncGenerator<Text> {
  for (const f of files) {
    const n = f.name.toLowerCase();
    if (n.endsWith(".zip")) yield* textsFromZip(f);
    else if (n.endsWith(".tgz") || n.endsWith(".tar.gz")) yield* textsFromTgz(f);
    else if (interesting(n) && f.size <= MAX_TEXT) {
      post({ type: "progress", stage: "read", label: f.name });
      yield { name: (f as any).webkitRelativePath || f.name, text: await f.text() };
    }
  }
}

async function recordsOf(t: Text): Promise<any[]> {
  if (/\.json$/i.test(t.name)) {
    const data = JSON.parse(t.text);
    return Array.isArray(data) ? data.filter((e) => e && typeof e.time === "string").map(classifyEntry) : [];
  }
  return parseWatchHistory(t.text, <any>{
    onProgress: (done: number, total: number) => post({ type: "progress", stage: "parse", done, total }),
  });
}

/** Same play exported twice (split archives, or HTML plus JSON) counts once. */
function dedupe(records: any[]) {
  const seen = new Set<string>();
  return records.filter((r) => {
    if (r.kind === "invalid") return true;
    const key = `${r.entry.time}|${r.entry.titleUrl ?? r.entry.title}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function run(timeZone: string) {
  post({ type: "progress", stage: "analyze" });
  const analysis: any = analyze(watchRecords, <any>{ timeZone });
  if (!analysis) throw new Error("EMPTY");
  const yearFmt = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric" });
  const searches: any = searchRecords.length ? summariseSearches(searchRecords, (t: number) => +yearFmt.format(t)) : {};
  const invalid = watchRecords.filter((r) => r.kind === "invalid").length;
  post({ type: "done", analysis, searches, subscriptions, invalid, total: watchRecords.length });
}

self.onmessage = async (e: MessageEvent<WorkerIn>) => {
  const msg = e.data;
  try {
    if (msg.type === "reanalyze") return run(msg.timeZone);
    watchRecords = [];
    searchRecords = [];
    subscriptions = 0;
    const found: Found[] = [];
    for await (const t of textsFrom(msg.files)) {
      const kind = sniffFile(t.name, t.text.slice(0, 400_000));
      if (!kind) continue;
      found.push({ name: t.name.split("/").pop() ?? t.name, kind });
      post({ type: "progress", stage: "found", found });
      if (kind === "subscriptions") subscriptions += Math.max(0, t.text.trim().split(/\r?\n/).length - 1);
      else if (kind === "watch") watchRecords.push(...(await recordsOf(t)));
      else searchRecords.push(...(await recordsOf(t)));
      post({ type: "progress", stage: "count", count: watchRecords.length });
    }
    watchRecords = dedupe(watchRecords);
    searchRecords = dedupe(searchRecords);
    if (!watchRecords.length) throw new Error(found.length ? "NO_WATCH" : "NOTHING");
    run(msg.timeZone);
  } catch (err) {
    const code = err instanceof Error ? err.message : String(err);
    post({ type: "error", code: <any>(["NO_WATCH", "NOTHING", "EMPTY"].includes(code) ? code : "READ"), detail: String(err) });
  }
};
