// Stand-in artwork for creators and videos when no real picture is available (the demo
// tape, a removed video, a channel without a picture). Drawn from the tape palette, keyed
// to the name so the same creator always gets the same label.

const TONES = [
  { bg: "#2430d6", ink: "#f7f7f2" },
  { bg: "#ff5b14", ink: "#0c0c10" },
  { bg: "#ffd60a", ink: "#0c0c10" },
  { bg: "#0c0c10", ink: "#ffd60a" },
  { bg: "#f7f7f2", ink: "#2430d6" },
  { bg: "#1b25a8", ink: "#ffd60a" },
];

function hash(text: string) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  return h >>> 0;
}

export function toneOf(name: string) {
  return TONES[hash(name) % TONES.length];
}

/** Up to two initials, script-aware (Persian names keep their first letters). */
export function initialsOf(name: string) {
  const words = name.replace(/[^\p{L}\p{N}\s]/gu, " ").trim().split(/\s+/).filter(Boolean);
  const first = (w: string) => [...w][0] ?? "";
  const letters = words.length > 1 ? first(words[0]) + first(words[1]) : [...(words[0] ?? "?")].slice(0, 2).join("");
  return letters.toLocaleUpperCase();
}

/** A short headline from a video title for the stand-in thumbnail. */
export function headlineOf(title: string) {
  const clean = title.replace(/\s*\(part \d+\)$/i, "").replace(/#\S+/g, "").trim();
  const words = clean.split(/\s+/);
  return words.length > 5 ? words.slice(0, 5).join(" ") + "…" : clean;
}
