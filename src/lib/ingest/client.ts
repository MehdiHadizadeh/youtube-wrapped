import type { Done, Progress, WorkerOut } from "./types";

export type IngestError = { code: "NO_WATCH" | "NOTHING" | "EMPTY" | "READ"; detail: string };

let worker: Worker | null = null;

function spawn() {
  worker?.terminate();
  worker = new Worker(new URL("./ingest.worker.ts", import.meta.url), { type: "module" });
  return worker;
}

function listen(w: Worker, onProgress: (p: Progress) => void) {
  return new Promise<Done>((resolve, reject) => {
    w.onmessage = (e: MessageEvent<WorkerOut>) => {
      const m = e.data;
      if (m.type === "progress") onProgress(m);
      else if (m.type === "done") resolve(m);
      else reject({ code: m.code, detail: m.detail } satisfies IngestError);
    };
    w.onerror = (e) => reject({ code: "READ", detail: e.message } satisfies IngestError);
  });
}

/** Reads and analyses the export in a worker. Files never leave this device. */
export function ingest(files: File[], timeZone: string, onProgress: (p: Progress) => void) {
  const w = spawn();
  const done = listen(w, onProgress);
  w.postMessage({ type: "start", files, timeZone });
  return done;
}

/** Re-runs the analysis for another time zone without re-reading the files. */
export function reanalyze(timeZone: string) {
  if (!worker) return Promise.reject({ code: "READ", detail: "no data" });
  const done = listen(worker, () => {});
  worker.postMessage({ type: "reanalyze", timeZone });
  return done;
}
