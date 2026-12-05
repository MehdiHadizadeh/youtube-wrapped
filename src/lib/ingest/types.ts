export type Found = { name: string; kind: "watch" | "search" | "subscriptions" };

export type WorkerIn =
  | { type: "start"; files: File[]; timeZone: string }
  | { type: "reanalyze"; timeZone: string };

export type Progress =
  | { type: "progress"; stage: "read"; label: string }
  | { type: "progress"; stage: "found"; found: Found[] }
  | { type: "progress"; stage: "parse"; done: number; total: number }
  | { type: "progress"; stage: "count"; count: number }
  | { type: "progress"; stage: "analyze" };

export type Done = {
  type: "done";
  analysis: Analysis;
  searches: Record<string, SearchYear>;
  subscriptions: number;
  invalid: number;
  total: number;
};

export type WorkerOut = Progress | Done | { type: "error"; code: "NO_WATCH" | "NOTHING" | "EMPTY" | "READ"; detail: string };

export type SearchYear = { count: number; unique: number; first: { t: number; query: string } | null; top: { query: string; n: number } | null };

export type Channel = { key: string; name: string; url?: string; first: number; last: number; total: number; count: number; video?: { id: string; title: string } | null };

export type Report = {
  year: number | null;
  start: number;
  end: number;
  totals: { videos: number; long: number; unique: number; channels: number; newChannels: number; shorts: number; removed: number; ads: number; posts: number; music: number; activeDays: number };
  topChannels: Channel[];
  rewatched: { id: string; url: string; title: string; channel: string | null; count: number }[];
  volume: { year: number; month: number; count: number }[];
  heat: number[][];
  night: { count: number; share: number; lateNights: number; latest: { t: number; minute: number } | null; evening: number };
  streak: { days: number; start: number; end: number } | null;
  peak: { weekday: number; hour: number; count: number } | null;
  weekdays: number[];
  daily: [number, number][];
  busiestDay: { key: number; count: number } | null;
  shortsFeed: { plays: number; certain: number; top: Channel[]; longest: { start: number; end: number; count: number } | null };
  sessions: { count: number; binges: number; longest: { start: number; end: number; count: number; first: { title: string; url: string }; last: { title: string; url: string } } | null };
  discoveries: Channel[];
  ghosts: Channel[];
  loyal: Channel[];
  firstPlay: { t: number; id: string; title: string; url: string; channel: string | null } | null;
  ads: { count: number; per100: number; top: { url: string; title: string; count: number }[] };
};

export type Analysis = { timeZone: string; years: number[]; all: Report; perYear: Record<string, Report> };
