// Draws the 1080x1920 tape-case share card. A composition of its own, not a
// screenshot of a slide. Everything is drawn locally; nothing is uploaded.
import type { StoryData } from "../story/slides";
import { num, weekdayShort, hh } from "../format";

export type CardOptions = { names: boolean; archetype: boolean; peak: boolean; thumb: boolean };

const C = { signal: "#2430d6", label: "#ff5b14", sticker: "#ffd60a", case: "#0c0c10", paper: "#f7f7f2", mute: "#5b5b66" };
const BRAND = '"Archivo Variable", "Vazirmatn Variable", sans-serif';
const OSD = '"Silkscreen", "Vazirmatn Variable", monospace';
const HAND = '"Gochi Hand", "Vazirmatn Variable", cursive';
const STICKER = '"Bowlby One", "Vazirmatn Variable", sans-serif';

export async function ensureFonts() {
  await Promise.all([
    document.fonts.load(`italic 900 100px ${BRAND}`),
    document.fonts.load(`400 40px ${OSD}`),
    document.fonts.load(`400 40px ${HAND}`),
    document.fonts.load(`400 40px ${STICKER}`),
    document.fonts.load(`400 40px "Vazirmatn Variable"`, "سلام"),
  ]);
}

function brand(ctx: CanvasRenderingContext2D, size: number) {
  ctx.font = `italic 900 ${size}px ${BRAND}`;
  try { (ctx as any).fontStretch = "ultra-expanded"; } catch { /* older engines ignore it */ }
  (ctx as any).letterSpacing = `${-size * 0.03}px`;
}
function plain(ctx: CanvasRenderingContext2D, font: string) {
  ctx.font = font;
  try { (ctx as any).fontStretch = "normal"; } catch { /* noop */ }
  (ctx as any).letterSpacing = "0px";
}

/** Shrinks a font until the text fits the width. */
function fit(ctx: CanvasRenderingContext2D, text: string, max: number, size: number, set: (s: number) => void) {
  let s = size;
  set(s);
  while (ctx.measureText(text).width > max && s > 20) set((s -= 4));
  return s;
}

function ellipsize(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > max) t = t.slice(0, -1);
  return t + "…";
}

function rotated(ctx: CanvasRenderingContext2D, x: number, y: number, deg: number, draw: () => void) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((deg * Math.PI) / 180);
  draw();
  ctx.restore();
}

/** Loads a thumbnail with CORS so it can be drawn onto the card; null if it fails. */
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

export function drawCard(canvas: HTMLCanvasElement, d: StoryData, o: CardOptions, thumb: HTMLImageElement | null = null) {
  const W = 1080, H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const r = d.report;
  ctx.textBaseline = "alphabetic";
  ctx.direction = "ltr";

  // Black clamshell case with the blue cover sleeve inside.
  ctx.fillStyle = C.case;
  ctx.fillRect(0, 0, W, H);
  const M = 48;
  ctx.fillStyle = C.signal;
  ctx.beginPath();
  ctx.roundRect(M, M, W - 2 * M, H - 2 * M, 28);
  ctx.fill();
  // Scanlines on the sleeve.
  ctx.save();
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.045)";
  for (let y = M; y < H - M; y += 6) ctx.fillRect(M, y, W - 2 * M, 2);
  ctx.restore();

  // Spine band.
  ctx.fillStyle = C.case;
  ctx.fillRect(M, M, W - 2 * M, 150);
  brand(ctx, 60);
  ctx.fillStyle = C.paper;
  ctx.fillText("YouTube Wrapped", M + 44, M + 98);
  plain(ctx, `400 40px ${OSD}`);
  ctx.fillStyle = C.sticker;
  ctx.textAlign = "right";
  ctx.fillText(d.label.toUpperCase(), W - M - 44, M + 94);
  ctx.textAlign = "left";

  // Hero number.
  const X = M + 44;
  const maxW = W - 2 * M - 88;
  const plays = num(r.totals.videos);
  ctx.fillStyle = C.paper;
  fit(ctx, plays, maxW, 300, (s) => brand(ctx, s));
  ctx.fillText(plays, X, 470);
  plain(ctx, `400 34px ${OSD}`);
  const sub = `PLAYS · ${r.totals.activeDays} DAYS${r.streak && r.streak.days > 1 ? ` · ${r.streak.days}-DAY STREAK` : ""}`;
  ctx.fillText(ellipsize(ctx, sub, maxW), X, 540);

  let y = 600;
  if (o.archetype) {
    ctx.fillStyle = C.sticker;
    const name = d.archetype.name;
    const words = name.split(" ");
    const lines = words.length > 2 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [name];
    const size = Math.min(...lines.map((l) => { let s = 0; fit(ctx, l, maxW, 120, (v) => { brand(ctx, v); s = v; }); return s; }));
    brand(ctx, size);
    for (const l of lines) { y += size * 0.95; ctx.fillText(l, X, y); }
    y += 40;
  }

  // Paper label: "Starring" with the top five, or a private note.
  const labelTop = y + 30;
  const top5 = r.topChannels.slice(0, 5);
  const lineH = 96;
  const labelH = 130 + (o.names ? top5.length : 1) * lineH;
  rotated(ctx, X, labelTop, -1.2, () => {
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(8, 16, maxW - 120, labelH);
    ctx.fillStyle = C.paper;
    ctx.fillRect(0, 0, maxW - 120, labelH);
    plain(ctx, `400 28px ${OSD}`);
    ctx.fillStyle = C.mute;
    ctx.fillText("STARRING", 30, 58);
    plain(ctx, `400 68px ${HAND}`);
    ctx.fillStyle = C.case;
    if (o.names) {
      top5.forEach((c, i) => ctx.fillText(ellipsize(ctx, `${i + 1}  ${c.name}`, maxW - 180), 30, 150 + i * lineH));
    } else {
      ctx.fillText(`${top5.length} creators, kept private`, 30, 150);
    }
  });

  // Rental sticker: the programmed timer.
  if (o.peak && r.peak) {
    const cx = W - M - 150, cy = H - M - 214;
    rotated(ctx, cx, cy, -9, () => {
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath(); ctx.arc(6, 14, 130, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.label;
      ctx.beginPath(); ctx.arc(0, 0, 130, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.case;
      ctx.textAlign = "center";
      plain(ctx, `400 30px ${STICKER}`);
      ctx.fillText("TIMER", 0, -46);
      plain(ctx, `400 54px ${STICKER}`);
      ctx.fillText(weekdayShort(r.peak!.weekday).toUpperCase(), 0, 12);
      ctx.fillText(hh(r.peak!.hour), 0, 70);
      ctx.textAlign = "left";
    });
  }

  // The number-one creator's channel picture as a round sticker, bottom left.
  if (thumb && o.thumb && thumb.naturalWidth === thumb.naturalHeight) {
    const d = 300, cx = X + 10 + d / 2, cy = H - M - 120 - d / 2;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath(); ctx.arc(cx + 8, cy + 14, d / 2 + 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.paper;
    ctx.beginPath(); ctx.arc(cx, cy, d / 2 + 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(thumb, cx - d / 2, cy - d / 2, d, d);
    ctx.restore();
  } else if (thumb && o.thumb) {
    // No channel picture: their most-played video, framed like a small TV.
    const tw = 470, th = Math.round((tw * 9) / 16);
    rotated(ctx, X + 10, H - M - 120 - th, -3, () => {
      ctx.fillStyle = "rgba(0,0,0,0.3)";
      ctx.fillRect(10, 18, tw + 24, th + 24);
      ctx.fillStyle = C.case;
      ctx.fillRect(0, 0, tw + 24, th + 24);
      ctx.drawImage(thumb, 12, 12, tw, th);
    });
  }

  // Footer.
  plain(ctx, `400 28px ${OSD}`);
  ctx.fillStyle = C.paper;
  ctx.fillText("MADE ON-DEVICE · UNOFFICIAL", X, H - M - 44);
  ctx.textAlign = "right";
  ctx.fillText("BE KIND, REWIND", W - M - 44, H - M - 44);
  ctx.textAlign = "left";
}

export function toBlob(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
}
