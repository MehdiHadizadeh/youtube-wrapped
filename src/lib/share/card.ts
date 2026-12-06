// Share cards. Each style is a composition of its own, drawn with Canvas 2D on the
// device; nothing is uploaded. Styles: top five shelf, tape case, rental receipt, VCR
// screen (all 1080x1920 for Stories) and a wide cassette label (1200x630 for posts).
import type { StoryData } from "../story/slides";
import { num, pct, weekdayShort, weekdayName, hh, monthName } from "../format";
import { toneOf, initialsOf, headlineOf } from "../art";

/** Printed on every card so a shared image leads back here. */
export const SITE = (import.meta.env.VITE_SITE_URL as string | undefined) ?? "mehdihadizadeh.github.io/youtube-wrapped";

/** The top five creators' channel pictures (null where missing) and the number one's most-played video. */
export type Pictures = { logos: (HTMLImageElement | null)[]; thumb: HTMLImageElement | null };

/** Which number the card leads with. */
export type Stat = "plays" | "days" | "streak" | "night" | "shorts";
export type CardOptions = { names: boolean; archetype: boolean; peak: boolean; pictures: boolean; stat: Stat };
export type CardStyle = "top5" | "shelf" | "case" | "receipt" | "screen" | "wide";
export type Swatch = "signal" | "label" | "sticker" | "case" | "paper";

export const STYLES: { id: CardStyle; name: string; w: number; h: number }[] = [
  { id: "top5", name: "Top creators", w: 1080, h: 1920 },
  { id: "shelf", name: "Tape shelf", w: 1080, h: 1920 },
  { id: "case", name: "Tape case", w: 1080, h: 1920 },
  { id: "receipt", name: "Rental receipt", w: 1080, h: 1920 },
  { id: "screen", name: "VCR screen", w: 1080, h: 1920 },
  { id: "wide", name: "Wide label", w: 1200, h: 630 },
];

const C = { signal: "#2430d6", label: "#ff5b14", sticker: "#ffd60a", case: "#0c0c10", paper: "#f7f7f2", mute: "#5b5b66" };

/** Field, ink on the field, and two accents, per swatch. All pairs pass WCAG AA for large text. */
export const SWATCHES: Record<Swatch, { name: string; field: string; ink: string; accent: string; accent2: string }> = {
  signal: { name: "Signal blue", field: C.signal, ink: C.paper, accent: C.sticker, accent2: C.label },
  label: { name: "Label orange", field: C.label, ink: C.case, accent: C.paper, accent2: C.signal },
  sticker: { name: "Sticker yellow", field: C.sticker, ink: C.case, accent: C.signal, accent2: C.label },
  case: { name: "Case black", field: C.case, ink: C.paper, accent: C.sticker, accent2: C.label },
  paper: { name: "Label paper", field: C.paper, ink: C.case, accent: C.signal, accent2: C.label },
};

const BRAND = '"Archivo Variable", "Vazirmatn Variable", sans-serif';
const OSD = '"Silkscreen", "Vazirmatn Variable", monospace';
const HAND = '"Gochi Hand", "Vazirmatn Variable", cursive';
const STICKER = '"Bowlby One", "Vazirmatn Variable", sans-serif';
const BODY = '"Archivo Variable", "Vazirmatn Variable", sans-serif';

export async function ensureFonts() {
  await Promise.all([
    document.fonts.load(`italic 900 100px ${BRAND}`),
    document.fonts.load(`700 40px ${BODY}`),
    document.fonts.load(`400 40px ${OSD}`),
    document.fonts.load(`400 40px ${HAND}`),
    document.fonts.load(`400 40px ${STICKER}`),
    document.fonts.load(`400 40px "Vazirmatn Variable"`, "سلام"),
  ]);
}

/** Loads an image with CORS so it can be drawn onto the card; null if it fails. */
export function loadImage(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.referrerPolicy = "no-referrer";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function toBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
}

// ---------- drawing helpers ----------

type Ctx = CanvasRenderingContext2D;

function brand(ctx: Ctx, size: number) {
  ctx.font = `italic 900 ${size}px ${BRAND}`;
  try { (ctx as any).fontStretch = "ultra-expanded"; } catch { /* older engines ignore it */ }
  (ctx as any).letterSpacing = `${-size * 0.03}px`;
}
function plain(ctx: Ctx, font: string, spacing = 0) {
  ctx.font = font;
  try { (ctx as any).fontStretch = "normal"; } catch { /* noop */ }
  (ctx as any).letterSpacing = `${spacing}px`;
}
function fit(ctx: Ctx, text: string, max: number, size: number, set: (s: number) => void) {
  let s = size;
  set(s);
  while (ctx.measureText(text).width > max && s > 18) set((s -= 4));
  return s;
}
function ellipsize(ctx: Ctx, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > max) t = t.slice(0, -1);
  return t + "…";
}
function rotated(ctx: Ctx, x: number, y: number, deg: number, draw: () => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((deg * Math.PI) / 180);
  draw();
  ctx.restore();
}
function scanlines(ctx: Ctx, x: number, y: number, w: number, h: number, alpha = 0.05) {
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  for (let yy = y; yy < y + h; yy += 6) ctx.fillRect(x, yy, w, 2);
}
function sticker(ctx: Ctx, cx: number, cy: number, r: number, fill: string, ink: string, lines: [string, number][], tilt = -9) {
  rotated(ctx, cx, cy, tilt, () => {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath(); ctx.arc(6, 14, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    const total = lines.reduce((a, [, s]) => a + s * 1.05, 0);
    let y = -total / 2;
    for (const [text, size] of lines) { plain(ctx, `400 ${size}px ${STICKER}`); y += size; ctx.fillText(text, 0, y - size * 0.12); y += size * 0.05; }
    ctx.textAlign = "left";
  });
}
function roundPicture(ctx: Ctx, img: HTMLImageElement, cx: number, cy: number, d: number, ring: string) {
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath(); ctx.arc(cx + 6, cy + 12, d / 2 + 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = ring;
  ctx.beginPath(); ctx.arc(cx, cy, d / 2 + 8, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); ctx.clip();
  const s = Math.min(img.naturalWidth, img.naturalHeight);
  ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, cx - d / 2, cy - d / 2, d, d);
  ctx.restore();
}
/** The channel picture in a ring, or the creator's initials on their tone when there is none. */
function logoDisc(ctx: Ctx, pic: HTMLImageElement | null, name: string, cx: number, cy: number, d: number, ring: string) {
  if (pic) return roundPicture(ctx, pic, cx, cy, d, ring);
  const tone = toneOf(name);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath(); ctx.arc(cx + 6, cy + 12, d / 2 + 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = ring;
  ctx.beginPath(); ctx.arc(cx, cy, d / 2 + 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = tone.bg;
  ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = tone.ink; ctx.textAlign = "center";
  brand(ctx, d * 0.38); ctx.fillText(initialsOf(name), cx, cy + d * 0.13);
  ctx.restore();
  ctx.textAlign = "left";
}
/** A 16:9 video frame: the real thumbnail, or a title card on the creator's tone. */
function videoFrame(ctx: Ctx, pic: HTMLImageElement | null, title: string, channel: string, x: number, y: number, w: number, h: number, gray = false) {
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.round(w * 0.025)); ctx.clip();
  if (pic) {
    if (gray) ctx.filter = "grayscale(1) contrast(1.25)";
    const r = Math.max(w / pic.naturalWidth, h / pic.naturalHeight);
    const sw = w / r, sh = h / r;
    ctx.drawImage(pic, (pic.naturalWidth - sw) / 2, (pic.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
    ctx.filter = "none";
  } else {
    const tone = toneOf(channel);
    ctx.fillStyle = gray ? "#d9d9d0" : tone.bg; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = gray ? "#16161c" : tone.ink;
    const words = headlineOf(title).split(" ");
    const size = Math.round(h * 0.16);
    brand(ctx, size);
    let line = "", yy = y + size * 1.4;
    for (const word of words) {
      const next = line ? line + " " + word : word;
      if (ctx.measureText(next).width > w - size && line) { ctx.fillText(line, x + size * 0.6, yy); yy += size * 1.02; line = word; }
      else line = next;
      if (yy > y + h - size * 0.6) break;
    }
    if (line && yy <= y + h - size * 0.6) ctx.fillText(line, x + size * 0.6, yy);
  }
  ctx.restore();
}
function demoStamp(ctx: Ctx, x: number, y: number, color: string) {
  rotated(ctx, x, y, -8, () => {
    plain(ctx, `400 40px ${STICKER}`, 4);
    const t = "DEMO TAPE";
    const w = ctx.measureText(t).width + 40;
    ctx.strokeStyle = color; ctx.lineWidth = 6;
    ctx.strokeRect(-w / 2, -40, w, 60);
    ctx.fillStyle = color; ctx.textAlign = "center";
    ctx.fillText(t, 0, 8);
    ctx.textAlign = "left";
  });
}

// ---------- facts shared by every style ----------

function facts(d: StoryData) {
  const r = d.report;
  const best = r.volume.reduce((a, b) => (b.count > a.count ? b : a), r.volume[0]);
  return {
    plays: num(r.totals.videos),
    days: num(r.totals.activeDays),
    streak: r.streak && r.streak.days > 1 ? r.streak.days : null,
    peak: r.peak ? `${weekdayShort(r.peak.weekday)} ${hh(r.peak.hour)}` : null,
    peakLong: r.peak ? `${weekdayName(r.peak.weekday)}s ${hh(r.peak.hour)}` : null,
    month: best && best.count ? (d.scope === "all" ? `${monthName(best.month).slice(0, 3)} ${best.year}` : monthName(best.month)) : null,
    ads: r.ads.count,
    shorts: r.shortsFeed.plays,
    top: r.topChannels.slice(0, 5),
    no1: r.topChannels[0]?.name ?? "",
    video: r.topChannels[0]?.video ?? null,
    label: d.label === "all time" ? "ALL TIME" : d.label,
  };
}

/** The numbers a card can lead with, for this report. */
export function statsFor(d: StoryData): { id: Stat; label: string }[] {
  const r = d.report;
  const out: { id: Stat; label: string }[] = [{ id: "plays", label: "Plays" }, { id: "days", label: "Days" }];
  if (r.streak && r.streak.days > 1) out.push({ id: "streak", label: "Streak" });
  if (r.night.share >= 0.05) out.push({ id: "night", label: "Night" });
  if (r.shortsFeed.plays >= 30) out.push({ id: "shorts", label: "Shorts" });
  return out;
}

/** The lead number, its unit, and the other basics as short lines. */
function headline(d: StoryData, stat: Stat) {
  const f = facts(d);
  const all: Record<Stat, [string, string] | null> = {
    plays: [f.plays, "PLAYS"],
    days: [f.days, "DAYS SHOWED UP"],
    streak: f.streak ? [String(f.streak), "DAY STREAK"] : null,
    night: d.report.night.share >= 0.05 ? [pct(d.report.night.share), "AFTER MIDNIGHT"] : null,
    shorts: f.shorts >= 30 ? [num(f.shorts), "SHORTS"] : null,
  };
  const pick: Stat = all[stat] ? stat : "plays";
  const [big, unit] = all[pick]!;
  const rest = (["plays", "days", "streak"] as Stat[])
    .filter((k) => k !== pick && all[k])
    .map((k) => (k === "plays" ? `${f.plays} PLAYS` : k === "days" ? `${f.days} DAYS` : `${f.streak}-DAY STREAK`));
  return { pick, big, unit, rest };
}

// ---------- styles ----------

/** Wraps text into at most maxLines lines of width max; the last line gets an ellipsis. */
function wrap(ctx: Ctx, text: string, max: number, maxLines: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > max && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = ellipsize(ctx, lines[maxLines - 1] + " …", max); }
  return lines;
}
function genreLines(ctx: Ctx, name: string, max: number, size: number) {
  const words = name.split(" ");
  const lines = words.length > 2 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [name];
  const s = Math.min(...lines.map((l) => { let v = 0; fit(ctx, l, max, size, (x) => { brand(ctx, x); v = x; }); return v; }));
  return { lines, size: s };
}

function drawCase(ctx: Ctx, W: number, H: number, d: StoryData, o: CardOptions, pics: Pictures, sw: (typeof SWATCHES)[Swatch]) {
  const f = facts(d);
  const M = 48, X = M + 44, maxW = W - 2 * M - 88;
  ctx.fillStyle = C.case; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = sw.field;
  ctx.beginPath(); ctx.roundRect(M, M, W - 2 * M, H - 2 * M, 28); ctx.fill();
  ctx.save(); ctx.clip(); scanlines(ctx, M, M, W - 2 * M, H - 2 * M, sw.ink === C.paper ? 0.045 : 0.03); ctx.restore();

  ctx.fillStyle = C.case; ctx.fillRect(M, M, W - 2 * M, 140);
  brand(ctx, 58); ctx.fillStyle = C.paper; ctx.fillText("YouTube Wrapped", X, M + 92);
  plain(ctx, `400 40px ${OSD}`); ctx.fillStyle = C.sticker; ctx.textAlign = "right"; ctx.fillText(f.label, W - M - 44, M + 90); ctx.textAlign = "left";

  const h = headline(d, o.stat);
  ctx.fillStyle = sw.ink;
  fit(ctx, h.big, maxW, 250, (s) => brand(ctx, s)); ctx.fillText(h.big, X, 410);
  plain(ctx, `400 32px ${OSD}`);
  ctx.fillText(ellipsize(ctx, [h.unit, ...h.rest].join(" · "), maxW), X, 498);

  let y = 536;
  if (o.archetype) {
    ctx.fillStyle = sw.accent;
    const g = genreLines(ctx, d.archetype.name, maxW, 112);
    brand(ctx, g.size);
    for (const l of g.lines) { y += g.size * 0.95; ctx.fillText(l, X, y); }
    y += 30;
  }

  const lineH = 74;
  const rows = o.names ? f.top.length : 1;
  const labelH = 104 + rows * lineH;
  const labelW = maxW - 110;
  rotated(ctx, X, y + 24, -1.2, () => {
    ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(8, 16, labelW, labelH);
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, labelW, labelH);
    plain(ctx, `400 26px ${OSD}`); ctx.fillStyle = C.mute; ctx.fillText("STARRING", 30, 52);
    plain(ctx, `400 58px ${HAND}`); ctx.fillStyle = C.case;
    if (o.names) f.top.forEach((c, i) => {
      const yy = 128 + i * lineH;
      if (o.pictures) {
        logoDisc(ctx, pics.logos[i] ?? null, c.name, 56, yy - 18, 46, C.case);
        plain(ctx, `400 58px ${HAND}`); ctx.fillStyle = C.case;
        ctx.fillText(ellipsize(ctx, c.name, labelW - 130), 100, yy);
      } else ctx.fillText(ellipsize(ctx, `${i + 1}  ${c.name}`, labelW - 60), 30, yy);
    });
    else ctx.fillText(`${f.top.length} creators, kept private`, 30, 128);
  });

  // Bottom: the number one's most-played video, their picture pinned to its corner.
  const fw = 452, fh = Math.round(fw * 9 / 16), fx = X + 6, fy = H - M - 120 - fh;
  if (o.pictures && f.video) {
    rotated(ctx, fx + fw / 2, fy + fh / 2, 2.5, () => {
      ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(-fw / 2 - 4, -fh / 2 + 6, fw + 24, fh + 24);
      ctx.fillStyle = C.paper; ctx.fillRect(-fw / 2 - 12, -fh / 2 - 12, fw + 24, fh + 24);
      videoFrame(ctx, pics.thumb, f.video!.title, f.no1, -fw / 2, -fh / 2, fw, fh);
    });
    plain(ctx, `400 24px ${OSD}`); ctx.fillStyle = sw.ink; ctx.fillText("MOST PLAYED", fx, fy - 30);
  }
  if (o.peak && f.peak) {
    const [day, time] = f.peak.split(" ");
    sticker(ctx, W - M - 150, H - M - 230, 124, sw.accent2 === sw.field ? C.sticker : sw.accent2, C.case, [["TIMER", 28], [day.toUpperCase(), 52], [time, 52]]);
  }

  plain(ctx, `700 28px ${BODY}`); ctx.fillStyle = sw.ink;
  ctx.fillText(SITE, X, H - M - 44);
  plain(ctx, `400 24px ${OSD}`);
  ctx.textAlign = "right"; ctx.fillText("BE KIND, REWIND", W - M - 44, H - M - 46); ctx.textAlign = "left";
}

function drawReceipt(ctx: Ctx, W: number, H: number, d: StoryData, o: CardOptions, pics: Pictures, sw: (typeof SWATCHES)[Swatch]) {
  const f = facts(d);
  ctx.fillStyle = sw.field; ctx.fillRect(0, 0, W, H);
  if (sw.field !== C.paper) scanlines(ctx, 0, 0, W, H, sw.ink === C.paper ? 0.04 : 0.025);

  // The receipt: thermal paper with a torn zigzag top and bottom.
  const PX = 130, PW = W - 2 * PX, PY = 150, PH = H - 270;
  const L = PX + 56, R = PX + PW - 56, mid = W / 2;
  const ink = "#16161c";
  rotated(ctx, W / 2, H / 2, -1.5, () => {
    ctx.translate(-W / 2, -H / 2);
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(PX + 12, PY + 18, PW, PH);
    ctx.fillStyle = "#fbfbf6";
    ctx.beginPath(); ctx.moveTo(PX, PY); for (let x = PX; x <= PX + PW; x += 30) ctx.lineTo(x, PY - (((x - PX) / 30) % 2 ? 14 : 0));
    ctx.lineTo(PX + PW, PY + PH); for (let x = PX + PW; x >= PX; x -= 30) ctx.lineTo(x, PY + PH + (((x - PX) / 30) % 2 ? 14 : 0));
    ctx.closePath(); ctx.fill();
    // On the paper swatch the receipt needs an edge to separate it from the ground.
    if (sw.field === C.paper) { ctx.strokeStyle = "#cfcfc4"; ctx.lineWidth = 3; ctx.stroke(); }

    let y = PY + 110;
    ctx.fillStyle = ink; ctx.textAlign = "center";
    brand(ctx, 56); ctx.fillText("YOUTUBE WRAPPED", mid, y);
    y += 52; plain(ctx, `400 26px ${OSD}`, 2); ctx.fillText("VIDEO RENTAL · EST. YOUR FIRST PLAY", mid, y);
    y += 42; ctx.fillText(`TAPE: ${f.label}`, mid, y);
    ctx.textAlign = "left";

    const rule = () => { y += 30; ctx.fillStyle = ink; for (let x = L; x < R; x += 22) ctx.fillRect(x, y, 12, 3); y += 20; };
    const line = (k: string, v: string, big = false) => {
      y += big ? 76 : 62;
      plain(ctx, `${big ? 800 : 600} ${big ? 46 : 38}px ${BODY}`); ctx.fillStyle = ink;
      ctx.fillText(k, L, y);
      ctx.textAlign = "right"; ctx.fillText(v, R, y); ctx.textAlign = "left";
    };

    rule();
    const h = headline(d, o.stat);
    const lead = { plays: "Plays", days: "Days you showed up", streak: "Longest streak", night: "After midnight", shorts: "Shorts (est.)" }[h.pick];
    line(lead, h.pick === "streak" ? `${h.big} days` : h.big, true);
    if (h.pick !== "plays") line("Plays", f.plays);
    if (h.pick !== "days") line("Days you showed up", f.days);
    if (f.streak && h.pick !== "streak") line("Longest streak", `${f.streak} days`);
    if (o.peak && f.peak) line("Peak hour", f.peak);
    if (f.shorts && h.pick !== "shorts") line("Shorts (est.)", num(f.shorts));
    rule();

    y += 46; plain(ctx, `400 26px ${OSD}`, 2); ctx.fillStyle = C.mute; ctx.fillText("RENTED MOST", L, y);
    if (o.names) {
      f.top.forEach((c, i) => {
        y += 66; plain(ctx, `400 50px ${HAND}`); ctx.fillStyle = ink;
        ctx.fillText(ellipsize(ctx, `${i + 1}. ${c.name}`, R - L - 140), L, y);
        plain(ctx, `700 32px ${BODY}`); ctx.textAlign = "right"; ctx.fillText(`×${num(c.count)}`, R, y); ctx.textAlign = "left";
      });
    } else { y += 56; plain(ctx, `400 44px ${HAND}`); ctx.fillStyle = ink; ctx.fillText(`${f.top.length} creators, kept private`, L, y); }
    rule();

    if (o.archetype) {
      y += 54; plain(ctx, `400 26px ${OSD}`, 2); ctx.fillStyle = C.mute; ctx.fillText("GENRE", L, y);
      y += 78; ctx.fillStyle = ink; fit(ctx, d.archetype.name.toUpperCase(), R - L, 72, (s) => brand(ctx, s)); ctx.fillText(d.archetype.name.toUpperCase(), L, y);
    }
    line("TOTAL DUE", "$0.00", true);

    // Barcode built from the play count, then the classic sign-off and the address.
    const by = PY + PH - 210;
    let x = L; const seed = f.plays.replace(/\D/g, "") || "1";
    for (let i = 0; x < R; i++) { const w = 3 + (+seed[i % seed.length] % 4) * 3; ctx.fillStyle = ink; ctx.fillRect(x, by, w, 84); x += w + 6 + (i % 3) * 2; }
    ctx.textAlign = "center"; plain(ctx, `400 28px ${OSD}`, 3); ctx.fillText("BE KIND, REWIND", mid, by + 132);
    plain(ctx, `700 26px ${BODY}`); ctx.fillStyle = C.mute; ctx.fillText(SITE, mid, by + 172); ctx.textAlign = "left";
  });

  // The most-played video, stapled over the bottom corner like a photo slip.
  if (o.pictures && f.video) {
    const fw = 320, fh = Math.round(fw * 9 / 16), cx = W - 230, cy = H - 330;
    rotated(ctx, cx, cy, 6, () => {
      ctx.fillStyle = "rgba(0,0,0,0.28)"; ctx.fillRect(-fw / 2 - 2, -fh / 2 + 8, fw + 24, fh + 24);
      ctx.fillStyle = "#fbfbf6"; ctx.fillRect(-fw / 2 - 12, -fh / 2 - 12, fw + 24, fh + 24);
      videoFrame(ctx, pics.thumb, f.video!.title, f.no1, -fw / 2, -fh / 2, fw, fh, true);
      ctx.fillStyle = "#9a9aa3"; ctx.fillRect(-40, -fh / 2 - 20, 80, 8);
    });
    logoDisc(ctx, pics.logos[0] ?? null, f.no1, cx - fw / 2 + 4, cy - fh / 2 - 6, 100, "#fbfbf6");
  }
}

function drawScreen(ctx: Ctx, W: number, H: number, d: StoryData, o: CardOptions, pics: Pictures, sw: (typeof SWATCHES)[Swatch]) {
  const f = facts(d);
  ctx.fillStyle = C.case; ctx.fillRect(0, 0, W, H);
  // The TV: a rounded screen inside a dark bezel, paused on the most-played video.
  const S = 56;
  ctx.fillStyle = sw.field;
  ctx.beginPath(); ctx.roundRect(S, S, W - 2 * S, H - 2 * S, 60); ctx.fill();
  ctx.save(); ctx.clip(); scanlines(ctx, S, S, W - 2 * S, H - 2 * S, sw.ink === C.paper ? 0.06 : 0.04);
  const glow = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, H * 0.7);
  glow.addColorStop(0, "rgba(255,255,255,0)"); glow.addColorStop(1, "rgba(0,0,0,0.28)");
  ctx.fillStyle = glow; ctx.fillRect(S, S, W - 2 * S, H - 2 * S); ctx.restore();

  const L = S + 64, R = W - S - 64;
  ctx.fillStyle = sw.ink;
  plain(ctx, `400 40px ${OSD}`, 2);
  ctx.fillText(o.pictures && f.video ? "PAUSE ❚❚" : "PLAY ▶", L, S + 104);
  ctx.textAlign = "right"; ctx.fillText(`SP  ${f.label}`, R, S + 104); ctx.textAlign = "left";

  let y = S + 150;
  if (o.pictures && f.video) {
    const fw = R - L, fh = Math.round(fw * 9 / 16);
    videoFrame(ctx, pics.thumb, f.video.title, f.no1, L, y, fw, fh);
    ctx.save(); ctx.beginPath(); ctx.roundRect(L, y, fw, fh, Math.round(fw * 0.025)); ctx.clip();
    scanlines(ctx, L, y, fw, fh, 0.06);
    const shade = ctx.createLinearGradient(0, y + fh * 0.45, 0, y + fh);
    shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(1, "rgba(0,0,0,0.75)");
    ctx.fillStyle = shade; ctx.fillRect(L, y, fw, fh); ctx.restore();
    logoDisc(ctx, pics.logos[0] ?? null, f.no1, L + 80, y + fh - 76, 104, C.paper);
    plain(ctx, `400 28px ${OSD}`, 2); ctx.fillStyle = C.sticker; ctx.fillText("NO. 1", L + 156, y + fh - 92);
    ctx.fillStyle = C.paper; fit(ctx, f.no1, fw - 200, 52, (s) => plain(ctx, `800 ${s}px ${BODY}`)); ctx.fillText(ellipsize(ctx, f.no1, fw - 200), L + 156, y + fh - 40);
    y += fh;
  }

  const h = headline(d, o.stat);
  y += 96;
  plain(ctx, `400 34px ${OSD}`, 2); ctx.fillStyle = sw.ink; ctx.fillText("TAPE COUNTER", L, y);
  fit(ctx, h.big, R - L, 230, (s) => brand(ctx, s)); y += 210; ctx.fillText(h.big, L, y);
  plain(ctx, `400 34px ${OSD}`, 2); y += 76; ctx.fillText(h.unit, L, y);

  // An OSD menu of the year.
  y += 90;
  const row = (k: string, v: string, hot = false) => {
    plain(ctx, `400 42px ${OSD}`, 2);
    ctx.fillStyle = hot ? sw.accent : sw.ink;
    ctx.fillText(k, L, y);
    ctx.textAlign = "right"; ctx.fillText(v, R, y); ctx.textAlign = "left";
    ctx.fillStyle = sw.ink; ctx.globalAlpha = 0.35;
    for (let x = L + ctx.measureText(k).width + 30; x < R - ctx.measureText(v).width - 30; x += 22) ctx.fillRect(x, y - 12, 8, 8);
    ctx.globalAlpha = 1; y += 76;
  };
  if (h.pick !== "plays") row("PLAYS", f.plays);
  if (h.pick !== "days") row("DAYS", f.days);
  if (f.streak && h.pick !== "streak") row("STREAK", `${f.streak}D`, true);
  if (o.peak && f.peak) row("TIMER", f.peak.toUpperCase());
  if (o.names && !(o.pictures && f.video) && f.top[0]) row("NO. 1", ellipsize(ctx, f.top[0].name.toUpperCase(), 500), true);

  if (o.archetype) {
    y += 40;
    plain(ctx, `400 34px ${OSD}`, 2); ctx.fillStyle = sw.ink; ctx.fillText("GENRE", L, y);
    ctx.fillStyle = sw.accent; fit(ctx, d.archetype.name, R - L, 104, (s) => brand(ctx, s)); y += 110; ctx.fillText(d.archetype.name, L, y);
  }
  plain(ctx, `700 28px ${BODY}`); ctx.fillStyle = sw.ink;
  ctx.fillText(SITE, L, H - S - 64);
}

function drawWide(ctx: Ctx, W: number, H: number, d: StoryData, o: CardOptions, pics: Pictures, sw: (typeof SWATCHES)[Swatch]) {
  const f = facts(d);
  // A VHS cassette seen from the front: black shell, paper label, window with reels.
  ctx.fillStyle = sw.field; ctx.fillRect(0, 0, W, H);
  if (sw.field !== C.paper) scanlines(ctx, 0, 0, W, H, 0.035);
  const B = { x: 50, y: 40, w: W - 100, h: H - 80 };
  ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.roundRect(B.x + 10, B.y + 16, B.w, B.h, 26); ctx.fill();
  ctx.fillStyle = C.case; ctx.beginPath(); ctx.roundRect(B.x, B.y, B.w, B.h, 26); ctx.fill();

  // Label.
  const Lb = { x: B.x + 40, y: B.y + 34, w: B.w - 80, h: 300 };
  ctx.fillStyle = C.paper; ctx.fillRect(Lb.x, Lb.y, Lb.w, Lb.h);
  ctx.fillStyle = sw.field === C.paper ? C.signal : sw.field; ctx.fillRect(Lb.x, Lb.y + Lb.h - 18, Lb.w, 18);
  const lx = Lb.x + 34;
  plain(ctx, `400 24px ${OSD}`, 2); ctx.fillStyle = C.mute; ctx.fillText(`YOUTUBE WRAPPED · ${f.label}`, lx, Lb.y + 50);
  const h = headline(d, o.stat);
  ctx.fillStyle = C.case; fit(ctx, h.big, 410, 120, (s) => brand(ctx, s)); ctx.fillText(h.big, lx, Lb.y + 170);
  plain(ctx, `700 30px ${BODY}`); ctx.fillText(ellipsize(ctx, [h.unit, ...h.rest].join(" · ").toLowerCase(), 560), lx, Lb.y + 220);
  if (o.archetype) { ctx.fillStyle = sw.field === C.paper || sw.field === C.sticker ? C.signal : sw.field; fit(ctx, d.archetype.name, 520, 44, (s) => brand(ctx, s)); ctx.fillText(d.archetype.name, lx, Lb.y + 268); }

  const rx = Lb.x + Lb.w - 420;
  if (o.names) {
    plain(ctx, `400 22px ${OSD}`, 2); ctx.fillStyle = C.mute; ctx.fillText("STARRING", rx, Lb.y + 50);
    f.top.slice(0, 4).forEach((c, i) => {
      const yy = Lb.y + 100 + i * 48;
      if (o.pictures) logoDisc(ctx, pics.logos[i] ?? null, c.name, rx + 16, yy - 12, 30, C.case);
      plain(ctx, `400 38px ${HAND}`); ctx.fillStyle = C.case;
      ctx.fillText(ellipsize(ctx, o.pictures ? c.name : `${i + 1} ${c.name}`, o.pictures ? 340 : 390), o.pictures ? rx + 46 : rx, yy);
    });
  }

  // Window with two reels; the most-played video sits to its left.
  const wy = Lb.y + Lb.h + 40, ww = 380, wx = B.x + 330;
  ctx.fillStyle = "#1b1b22"; ctx.beginPath(); ctx.roundRect(wx, wy, ww, 150, 14); ctx.fill();
  for (const cx of [wx + 90, wx + ww - 90]) {
    ctx.fillStyle = "#2c2c34"; ctx.beginPath(); ctx.arc(cx, wy + 75, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.paper; ctx.beginPath(); ctx.arc(cx, wy + 75, 20, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#3a2a1a"; ctx.fillRect(wx + 142, wy + 66, ww - 284, 18);
  if (o.pictures && f.video) videoFrame(ctx, pics.thumb, f.video.title, f.no1, B.x + 40, wy + 4, 252, 142);
  const ex = B.x + B.w - 40;
  ctx.textAlign = "right";
  if (o.peak && f.peak) { plain(ctx, `400 26px ${OSD}`, 2); ctx.fillStyle = C.sticker; ctx.fillText(`TIMER ${f.peak.toUpperCase()}`, ex, wy + 60); }
  plain(ctx, `700 24px ${BODY}`); ctx.fillStyle = C.paper;
  const [host, ...path] = SITE.split("/");
  ctx.fillText(host, ex, path.length ? wy + 108 : wy + 140);
  if (path.length) ctx.fillText("/" + path.join("/"), ex, wy + 140);
  ctx.textAlign = "left";
}

function drawTop5(ctx: Ctx, W: number, H: number, d: StoryData, o: CardOptions, pics: Pictures, sw: (typeof SWATCHES)[Swatch]) {
  const f = facts(d);
  const h = headline(d, o.stat);
  const M = 90, R = W - M;
  ctx.fillStyle = sw.field; ctx.fillRect(0, 0, W, H);
  if (sw.field !== C.paper) scanlines(ctx, 0, 0, W, H, sw.ink === C.paper ? 0.045 : 0.03);
  const logo = (i: number) => (o.pictures ? pics.logos[i] ?? null : null);
  const hide = (x: number, y: number, w: number, hh: number, color: string) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, hh); };
  const soft = sw.ink === C.paper ? "rgba(247,247,242,0.18)" : "rgba(12,12,16,0.16)";

  ctx.fillStyle = sw.ink;
  plain(ctx, `400 32px ${OSD}`, 2); ctx.fillText("YOUTUBE WRAPPED", M, 128);
  ctx.textAlign = "right"; ctx.fillText(f.label, R, 128); ctx.textAlign = "left";
  fit(ctx, "My top creators", R - M, 128, (s) => brand(ctx, s)); ctx.fillText("My top creators", M, 262);

  // Number one gets the stage: a big picture, the rank on a sticker, the name underneath.
  const one = f.top[0];
  if (one) {
    const d1 = 430, cx = W / 2, cy = 560;
    if (o.names) logoDisc(ctx, logo(0), one.name, cx, cy, d1, C.paper);
    else sticker(ctx, cx, cy, d1 / 2, C.paper, C.case, [["?", d1 * 0.42]], 0);
    sticker(ctx, cx - d1 / 2 + 40, cy - d1 / 2 + 50, 70, sw.accent2 === sw.field ? C.sticker : sw.accent2, C.case, [["1", 84]], -8);
    ctx.textAlign = "center";
    if (o.names) {
      ctx.fillStyle = sw.ink;
      const g = genreLines(ctx, one.name, R - M, 92);
      brand(ctx, g.size);
      let ty = cy + d1 / 2 + 40;
      for (const l of g.lines) { ty += g.size; ctx.fillText(l, cx, ty); }
      plain(ctx, `400 30px ${OSD}`, 2); ctx.fillStyle = sw.accent; ctx.fillText(`${num(one.count)} PLAYS`, cx, ty + 56);
    } else {
      hide(cx - 260, cy + d1 / 2 + 60, 520, 70, sw.accent);
    }
    ctx.textAlign = "left";
  }

  // Two to five as a plain numbered list.
  const rows = f.top.slice(1, 5);
  const top = 1130, rh = 132;
  rows.forEach((c, k) => {
    const y = top + k * rh, mid = y + rh / 2;
    ctx.fillStyle = soft; ctx.fillRect(M, y, R - M, 2);
    ctx.fillStyle = sw.accent; brand(ctx, 84); ctx.fillText(String(k + 2), M, mid + 30);
    const dd = 96, dx = M + 110 + dd / 2;
    if (o.names) logoDisc(ctx, logo(k + 1), c.name, dx, mid, dd, C.paper);
    const nx = M + 110 + dd + 34;
    plain(ctx, `400 28px ${OSD}`, 2); ctx.fillStyle = sw.ink; ctx.textAlign = "right";
    const cnt = num(c.count); ctx.fillText(cnt, R, mid + 10); const cw = ctx.measureText(cnt).width; ctx.textAlign = "left";
    const room = R - 30 - cw - (o.names ? nx : M + 110);
    if (o.names) {
      ctx.fillStyle = sw.ink; fit(ctx, c.name, room, 54, (s) => plain(ctx, `800 ${s}px ${BODY}`));
      ctx.fillText(ellipsize(ctx, c.name, room), nx, mid + 18);
    } else hide(M + 110, mid - 20, room * (0.8 - k * 0.1), 40, soft);
  });

  // Footer: the lead number and the genre, then the address.
  const fy = H - 150;
  ctx.fillStyle = soft; ctx.fillRect(M, fy - 96, R - M, 2);
  ctx.fillStyle = sw.ink; brand(ctx, 64); ctx.fillText(h.big, M, fy);
  const bw = ctx.measureText(h.big).width;
  plain(ctx, `400 28px ${OSD}`, 2); ctx.fillText(h.unit, M + bw + 22, fy - 6);
  if (o.archetype) { ctx.fillStyle = sw.accent; ctx.textAlign = "right"; fit(ctx, d.archetype.name, R - M - bw - 340, 56, (s) => brand(ctx, s)); ctx.fillText(d.archetype.name, R, fy); ctx.textAlign = "left"; }
  plain(ctx, `700 28px ${BODY}`); ctx.fillStyle = sw.ink; ctx.fillText(SITE, M, H - 80);
  plain(ctx, `400 24px ${OSD}`); ctx.textAlign = "right"; ctx.fillText("BE KIND, REWIND", R, H - 82); ctx.textAlign = "left";
}

function drawShelf(ctx: Ctx, W: number, H: number, d: StoryData, o: CardOptions, pics: Pictures, sw: (typeof SWATCHES)[Swatch]) {
  const f = facts(d);
  const h = headline(d, o.stat);
  const M = 90, R = W - M;
  ctx.fillStyle = sw.field; ctx.fillRect(0, 0, W, H);
  if (sw.field !== C.paper) scanlines(ctx, 0, 0, W, H, sw.ink === C.paper ? 0.045 : 0.03);

  ctx.fillStyle = sw.ink;
  plain(ctx, `400 32px ${OSD}`, 2); ctx.fillText("YOUTUBE WRAPPED", M, 128);
  ctx.textAlign = "right"; ctx.fillText(f.label, R, 128); ctx.textAlign = "left";
  fit(ctx, "My tape shelf", R - M, 132, (s) => brand(ctx, s)); ctx.fillText("My tape shelf", M, 264);

  // The cabinet: a dark back wall framed in black, with a plank the tapes stand on.
  const cx0 = M - 24, cx1 = R + 24, cy0 = 340, plank = 1500;
  ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.fillRect(cx0 + 10, cy0 + 16, cx1 - cx0, plank + 52 - cy0);
  ctx.fillStyle = C.case; ctx.fillRect(cx0, cy0, cx1 - cx0, plank + 46 - cy0);
  ctx.fillStyle = "#1b1b22"; ctx.fillRect(cx0 + 18, cy0 + 18, cx1 - cx0 - 36, plank - cy0 - 18);
  ctx.fillStyle = "#2c2c34"; ctx.fillRect(cx0, plank, cx1 - cx0, 8);

  const tapes = f.top.slice(0, 5);
  const n = Math.max(1, tapes.length), gap = 14, bw = (R - M - gap * (n - 1)) / n, bh = 1020;
  tapes.forEach((c, i) => {
    const x = M + i * (bw + gap), lift = i === 0 ? 70 : 0, y = plank - bh - lift;
    const tone = toneOf(c.name);
    // Number one sticks up, half pulled off the shelf.
    rotated(ctx, x + bw / 2, y + bh, 0, () => {
      ctx.translate(-bw / 2, -bh);
      ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(8, 10, bw, bh);
      ctx.fillStyle = "#0e0e13"; ctx.beginPath(); ctx.roundRect(0, 0, bw, bh, 10); ctx.fill();
      // Colour band with the creator's picture.
      ctx.fillStyle = o.names ? tone.bg : "#2c2c34"; ctx.beginPath(); ctx.roundRect(0, 0, bw, 170, [10, 10, 0, 0]); ctx.fill();
      if (o.names) logoDisc(ctx, o.pictures ? pics.logos[i] ?? null : null, c.name, bw / 2, 88, Math.min(116, bw - 40), C.paper);
      else { ctx.fillStyle = C.paper; ctx.textAlign = "center"; brand(ctx, 80); ctx.fillText("?", bw / 2, 116); ctx.textAlign = "left"; }
      // Rank.
      ctx.fillStyle = i === 0 ? C.sticker : C.paper; ctx.textAlign = "center"; brand(ctx, 92); ctx.fillText(String(i + 1), bw / 2 - 4, 278); ctx.textAlign = "left";
      // Paper label with the name written up the spine.
      const lx = 22, lw = bw - 44, ly = 310, lh = bh - 470;
      ctx.fillStyle = C.paper; ctx.fillRect(lx, ly, lw, lh);
      ctx.fillStyle = sw.field === C.paper ? C.signal : sw.field; ctx.fillRect(lx, ly + lh - 14, lw, 14);
      ctx.save();
      ctx.translate(lx + lw / 2, ly + lh - 34);
      ctx.rotate(-Math.PI / 2);
      if (o.names) {
        ctx.fillStyle = C.case;
        const size = fit(ctx, c.name, lh - 60, Math.min(64, lw - 22), (s) => plain(ctx, `400 ${s}px ${HAND}`));
        ctx.fillText(ellipsize(ctx, c.name, lh - 60), 0, size * 0.34);
      } else { ctx.fillStyle = "#cfcfc4"; ctx.fillRect(0, -18, (lh - 60) * (0.85 - i * 0.1), 36); }
      ctx.restore();
      // Plays at the foot of the spine.
      ctx.textAlign = "center";
      ctx.fillStyle = C.sticker; brand(ctx, 46); ctx.fillText(num(c.count), bw / 2, bh - 86);
      ctx.fillStyle = C.paper; plain(ctx, `400 20px ${OSD}`, 2); ctx.fillText("PLAYS", bw / 2, bh - 50);
      ctx.textAlign = "left";
    });
  });

  // Footer: the lead number and the genre, then the address.
  const fy = H - 150;
  ctx.fillStyle = sw.ink; brand(ctx, 64); ctx.fillText(h.big, M, fy);
  const bwid = ctx.measureText(h.big).width;
  plain(ctx, `400 28px ${OSD}`, 2); ctx.fillText(h.unit, M + bwid + 22, fy - 6);
  if (o.archetype) { ctx.fillStyle = sw.accent; ctx.textAlign = "right"; fit(ctx, d.archetype.name, R - M - bwid - 340, 56, (s) => brand(ctx, s)); ctx.fillText(d.archetype.name, R, fy); ctx.textAlign = "left"; }
  plain(ctx, `700 28px ${BODY}`); ctx.fillStyle = sw.ink; ctx.fillText(SITE, M, H - 80);
  plain(ctx, `400 24px ${OSD}`); ctx.textAlign = "right"; ctx.fillText("BE KIND, REWIND", R, H - 82); ctx.textAlign = "left";
}

const RENDERERS: Record<CardStyle, typeof drawCase> = { top5: drawTop5, shelf: drawShelf, case: drawCase, receipt: drawReceipt, screen: drawScreen, wide: drawWide };

export function drawCard(canvas: HTMLCanvasElement, d: StoryData, o: CardOptions, pics: Pictures, style: CardStyle = "case", swatch: Swatch = "signal") {
  const spec = STYLES.find((s) => s.id === style)!;
  canvas.width = spec.w;
  canvas.height = spec.h;
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "alphabetic";
  ctx.direction = "ltr";
  RENDERERS[style](ctx, spec.w, spec.h, d, o, pics, SWATCHES[swatch]);
  if (d.demo) {
    // Each style has one empty spot for the stamp, away from the numbers and names.
    const spot: Record<CardStyle, [number, number]> = {
      top5: [spec.w - 230, 420],
      shelf: [spec.w - 250, 1620],
      case: [spec.w - 300, spec.h - 500],
      receipt: [spec.w / 2 - 120, spec.h - 52],
      screen: [spec.w - 260, spec.h - 230],
      wide: [560, 500],
    };
    const sw = SWATCHES[swatch];
    const color = style === "wide" ? C.label : style === "receipt" ? (sw.field === C.label ? C.case : C.label) : sw.accent2 === sw.field ? C.case : sw.accent2;
    demoStamp(ctx, spot[style][0], spot[style][1], color);
  }
}
