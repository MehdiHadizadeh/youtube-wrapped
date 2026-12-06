import type { Report, SearchYear } from "../ingest/types";
import { archetypeOf } from "../core/extras.js";

export type Field = "signal" | "label" | "sticker" | "case";
export type SlideKind =
  | "year" | "grid" | "first" | "hour" | "binge" | "shorts" | "months" | "years" | "ads"
  | "shelf" | "topone" | "rewatch" | "discover" | "loyal" | "search" | "verdict";
export type Slide = { kind: SlideKind; field: Field; act: number };
export type Scope = number | "all";

export type StoryData = {
  scope: Scope;
  /** "2026" or "all time", for labels. */
  label: string;
  report: Report;
  archetype: { id: string; name: string; rule: string; line: string; facts: string[]; scores?: { id: string; name: string; value: number }[] };
  search: SearchYear | null;
  /** Plays per year, for the all-time story. */
  years: { year: number; plays: number }[];
  /** Whether the viewer chose to load video thumbnails from YouTube. */
  thumbs: boolean;
  /** Built from the synthetic demo tape, not a real export. */
  demo: boolean;
};

export function buildStory(
  scope: Scope,
  report: Report,
  search: SearchYear | null,
  years: { year: number; plays: number }[],
  thumbs: boolean,
  demo = false,
): { data: StoryData; slides: Slide[] } {
  const r = report;
  const all = scope === "all";
  const live = r.totals.videos - r.totals.removed;
  const out: Slide[] = [];
  const push = (kind: SlideKind, field: Field, act: number, when = true) => when && out.push({ kind, field, act });

  // Act 1, arrival: how much, how often, where it started.
  push("year", "signal", 1);
  push("grid", "signal", 1, !all && r.daily.length >= 14);
  push("first", "signal", 1, !!r.firstPlay);
  // Act 2, habits: when, how long, how you scrolled; the ads close it like an intermission.
  push("hour", "label", 2, !!r.peak && r.totals.videos >= 20);
  // The day grid already shows the months; the month chart only stands in when there is no grid.
  push("months", "label", 2, !all && r.daily.length < 14 && r.volume.filter((m) => m.count > 0).length >= 3);
  push("years", "label", 2, all && years.length >= 2);
  push("binge", "label", 2, (r.sessions.longest?.count ?? 0) >= 4 && (r.sessions.longest?.end ?? 0) - (r.sessions.longest?.start ?? 0) >= 45 * 60000);
  push("shorts", "label", 2, r.shortsFeed.plays >= 30);
  push("ads", "case", 2, r.ads.count >= 10);
  // Act 3, people: newcomers, then the shelf from 5 to 2 with number one held back, then the reveal.
  push("discover", "sticker", 3, !all && r.totals.newChannels >= 5 && r.discoveries.length >= 3);
  push("loyal", "sticker", 3, all && r.loyal.length >= 1);
  push("shelf", "sticker", 3, r.topChannels.length >= 3);
  push("topone", "sticker", 3, r.topChannels.length >= 1 && live >= 10);
  push("rewatch", "sticker", 3, (r.rewatched[0]?.count ?? 0) >= 2);
  push("search", "signal", 3, !!search && search.count >= 5);
  // The verdict is the last slide; the story then lands on the card page.
  push("verdict", "case", 4);

  return {
    data: {
      scope, label: all ? "all time" : String(scope), report: r,
      archetype: archetypeOf(r) as StoryData["archetype"], search, years, thumbs, demo,
    },
    slides: out,
  };
}

/** Sums search years for the all-time story. */
export function mergeSearches(byYear: Record<string, SearchYear>): SearchYear | null {
  const ys = Object.values(byYear);
  if (!ys.length) return null;
  const first = ys.map((y) => y.first).filter(Boolean).sort((a, b) => a!.t - b!.t)[0] ?? null;
  const top = ys.map((y) => y.top).filter(Boolean).sort((a, b) => b!.n - a!.n)[0] ?? null;
  return { count: ys.reduce((a, y) => a + y.count, 0), unique: ys.reduce((a, y) => a + y.unique, 0), first, top };
}

export const thumbUrl = (id: string) => `https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`;
