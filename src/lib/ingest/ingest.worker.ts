/// <reference lib="webworker" />
// Reads a Takeout export (ZIP parts, .tgz, loose files) and analyses it. Runs off the
// main thread; nothing here touches the network. Every file is streamed: no file is ever
// held whole in memory, so there is no size limit beyond time.
import { ZipReader, BlobReader, configure } from "@zip.js/zip.js";
import { analyze } from "../core/analysis.js";
import { sniffFile, summariseSearches } from "../core/extras.js";
import { htmlRecords, jsonRecords, dedupe } from "../core/stream.js";
import type { WorkerIn, WorkerOut, Found } from "./types";

configure({ useWebWorkers: false });

const SNIFF = 400_000;
const post = (m: WorkerOut) => (self as unknown as Worker).postMessage(m);

/** One file to read: its bytes arrive in chunks. */
type Source = { name: string; size: number; chunks: AsyncIterable<Uint8Array> };

let watchRecords: any[] = [];
let searchRecords: any[] = [];
let subscriptions = 0;

function interesting(name: string) {
  return /\.(html?|json|csv)$/i.test(name) && !/__MACOSX\//.test(name);
}

/** Chunks of a stream; leaving early cancels it. */
async function* chunksOf(stream: ReadableStream<Uint8Array>) {
  const reader = stream.getReader();
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return;
      yield value;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

async function* sourcesFromZip(file: File): AsyncGenerator<Source> {
  const reader = new ZipReader(new BlobReader(file));
  try {
    for (const entry of await reader.getEntries()) {
      if (entry.directory || !interesting(entry.filename)) continue;
      // Skip the big unrelated folders early: only YouTube files can carry history.
      if (!/youtube/i.test(entry.filename) && !/history|historial|verlauf|historique|تاریخچه/i.test(entry.filename)) continue;
      const pipe = new TransformStream<Uint8Array, Uint8Array>();
      // A reader that stops early cancels the pipe, which ends getData with an error.
      const writing = entry.getData!(pipe.writable).catch(() => {});
      yield { name: entry.filename, size: entry.uncompressedSize, chunks: chunksOf(pipe.readable) };
      await writing;
    }
  } finally {
    await reader.close();
  }
}

/** Pulls exact byte counts out of a stream of chunks. */
class Bytes {
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private rest: Uint8Array = new Uint8Array(0);
  constructor(stream: ReadableStream<Uint8Array>) {
    this.reader = stream.getReader();
  }
  /** Up to max bytes, or null at the end of the stream. */
  async chunk(max: number): Promise<Uint8Array | null> {
    if (!this.rest.length) {
      const { value, done } = await this.reader.read();
      if (done) return null;
      this.rest = value;
    }
    const out = this.rest.subarray(0, max);
    this.rest = this.rest.subarray(out.length);
    return out;
  }
  /** Exactly n bytes, or null if the stream ends first. */
  async read(n: number): Promise<Uint8Array | null> {
    const out = new Uint8Array(n);
    for (let got = 0; got < n; ) {
      const c = await this.chunk(n - got);
      if (!c) return null;
      out.set(c, got);
      got += c.length;
    }
    return out;
  }
  async skip(n: number) {
    while (n > 0) {
      const c = await this.chunk(n);
      if (!c) return;
      n -= c.length;
    }
  }
  cancel() {
    this.reader.cancel().catch(() => {});
  }
}

/** Streaming tar reader over a gzip stream; yields only the interesting files. */
async function* sourcesFromTgz(file: File): AsyncGenerator<Source> {
  const bytes = new Bytes(file.stream().pipeThrough(new DecompressionStream("gzip")));
  const dec = new TextDecoder();
  let longName: string | null = null;
  try {
    for (;;) {
      const header = await bytes.read(512);
      if (!header || header.every((b) => b === 0)) return;
      const str = (a: number, l: number) => dec.decode(header.subarray(a, a + l)).replace(/\0.*$/s, "");
      const size = parseInt(str(124, 12).trim() || "0", 8);
      const type = str(156, 1);
      const name = longName ?? (str(345, 155) ? `${str(345, 155)}/${str(0, 100)}` : str(0, 100));
      longName = null;
      const pad = (512 - (size % 512)) % 512;
      if (type === "L") {
        longName = dec.decode((await bytes.read(size)) ?? new Uint8Array(0)).replace(/\0.*$/s, "");
        await bytes.skip(pad);
        continue;
      }
      if (!((type === "0" || type === "") && interesting(name))) {
        await bytes.skip(size + pad);
        continue;
      }
      let left = size;
      const chunks = (async function* () {
        while (left > 0) {
          const c = await bytes.chunk(left);
          if (!c) return;
          left -= c.length;
          yield c;
        }
      })();
      yield { name, size, chunks };
      // Whatever the reader left unread, plus the padding.
      await bytes.skip(left + pad);
    }
  } finally {
    bytes.cancel();
  }
}

async function* sourcesFrom(files: File[]): AsyncGenerator<Source> {
  for (const f of files) {
    const n = f.name.toLowerCase();
    if (n.endsWith(".zip")) yield* sourcesFromZip(f);
    else if (n.endsWith(".tgz") || n.endsWith(".tar.gz")) yield* sourcesFromTgz(f);
    else if (interesting(n)) yield { name: (f as any).webkitRelativePath || f.name, size: f.size, chunks: chunksOf(f.stream()) };
  }
}

/** Decoded text of a source, reporting how far through it the reader is. */
async function* textOf(s: Source): AsyncGenerator<string> {
  const dec = new TextDecoder();
  let done = 0;
  let shown = 0;
  for await (const c of s.chunks) {
    done += c.length;
    if (done - shown > 2 * 1024 * 1024) {
      shown = done;
      post({ type: "progress", stage: "parse", done, total: Math.max(done, s.size) });
    }
    const text = dec.decode(c, { stream: true });
    if (text) yield text;
  }
  const tail = dec.decode();
  if (tail) yield tail;
}

/** Reads the start of a source to decide what it is, then hands back the whole text. */
async function sniff(s: Source) {
  const text = textOf(s);
  let head = "";
  let ended = false;
  while (head.length < SNIFF) {
    const r = await text.next();
    if (r.done) {
      ended = true;
      break;
    }
    head += r.value;
  }
  const kind = sniffFile(s.name, head) as Found["kind"] | null;
  if (!kind) {
    await text.return(undefined);
    return null;
  }
  const all = (async function* () {
    yield head;
    if (!ended) yield* text;
  })();
  return { kind, text: all };
}

async function read(files: File[]) {
  const found: Found[] = [];
  for await (const s of sourcesFrom(files)) {
    post({ type: "progress", stage: "read", label: s.name.split("/").pop() ?? "" });
    const sniffed = await sniff(s);
    if (!sniffed) continue;
    const { kind, text } = sniffed;
    found.push({ name: s.name.split("/").pop() ?? s.name, kind });
    post({ type: "progress", stage: "found", found });
    if (kind === "subscriptions") {
      let csv = "";
      for await (const t of text) csv += t;
      subscriptions += Math.max(0, csv.trim().split(/\r?\n/).length - 1);
      continue;
    }
    const into = kind === "watch" ? watchRecords : searchRecords;
    const batches = /\.json$/i.test(s.name) ? jsonRecords(text) : htmlRecords(text);
    for await (const batch of batches) {
      for (const r of batch) into.push(r);
      post({ type: "progress", stage: "count", count: watchRecords.length });
    }
  }
  return found;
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
    const found = await read(msg.files);
    watchRecords = dedupe(watchRecords);
    searchRecords = dedupe(searchRecords);
    if (!watchRecords.length) throw new Error(found.length ? "NO_WATCH" : "NOTHING");
    run(msg.timeZone);
  } catch (err) {
    const code = err instanceof Error ? err.message : String(err);
    post({ type: "error", code: <any>(["NO_WATCH", "NOTHING", "EMPTY"].includes(code) ? code : "READ"), detail: String(err) });
  }
};
