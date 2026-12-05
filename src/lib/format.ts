const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const num = (n: number) => n.toLocaleString("en-US");
export const pct = (x: number) => `${Math.round(x * 100)}%`;
export const monthName = (m: number) => MONTHS[m - 1];
export const weekdayName = (d: number) => WEEKDAYS[d];
export const weekdayShort = (d: number) => WEEKDAYS[d].slice(0, 3);
export const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** A part of the day for an hour, used in sentences ("Tuesday nights"). */
export function partOfDay(h: number) {
  if (h < 5) return "small hours";
  if (h < 12) return "mornings";
  if (h < 17) return "afternoons";
  if (h < 22) return "evenings";
  return "nights";
}

export function makeFmt(timeZone: string) {
  const date = new Intl.DateTimeFormat("en-GB", { timeZone, day: "numeric", month: "short", year: "numeric" });
  const day = new Intl.DateTimeFormat("en-GB", { timeZone, day: "numeric", month: "short" });
  const time = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const monthYear = new Intl.DateTimeFormat("en-GB", { timeZone, month: "long", year: "numeric" });
  return {
    monthYear: (t: number) => monthYear.format(t),
    date: (t: number) => date.format(t),
    day: (t: number) => day.format(t),
    time: (t: number) => time.format(t),
    // Streak keys are UTC midnights of the local viewing day.
    dayKey: (k: number, year = false) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}) }).format(k),
  };
}

/** Minutes after 05:00 (the engine's viewing-day clock) back to a wall-clock time. */
export function clockOf(minute: number) {
  const m = (minute + 5 * 60) % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

export const reducedMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Svelte action: counts a number up from 0 when it mounts, like a tape counter. */
export function countUp(node: HTMLElement, opts: { to: number; ms?: number; format?: (n: number) => string }) {
  const format = opts.format ?? num;
  if (reducedMotion()) {
    node.textContent = format(opts.to);
    return {};
  }
  const ms = opts.ms ?? 1100;
  const start = performance.now();
  let raf = 0;
  const tick = (now: number) => {
    // A frame timestamp can predate start; clamp so the counter never shows negatives.
    const p = Math.min(1, Math.max(0, (now - start) / ms));
    const eased = 1 - Math.pow(1 - p, 4);
    node.textContent = format(Math.round(opts.to * eased));
    if (p < 1) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return { destroy: () => cancelAnimationFrame(raf) };
}
