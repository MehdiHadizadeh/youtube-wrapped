// Share cards. Each style is a composition of its own, drawn with Canvas 2D on the
// device; nothing is uploaded. Styles: tape case, rental receipt, VCR screen (all
// 1080x1920 for Stories) and a wide cassette label (1200x630 for posts and links).
import type { StoryData } from "../story/slides";
import { num, weekdayShort, weekdayName, hh, monthName } from "../format";

export type CardOptions = { names: boolean; archetype: boolean; peak: boolean; thumb: boolean };
export type CardStyle = "case" | "receipt" | "screen" | "wide";
export type Swatch = "signal" | "label" | "sticker" | "case" | "paper";

export const STYLES: { id: CardStyle; name: string; w: number; h: number }[] = [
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
    label: d.label === "all time" ? "ALL TIME" : d.label,
  };
}

// ---------- styles ----------

function drawCase(ctx: Ctx, W: number, H: number, d: StoryData, o: CardOptions, pic: HTMLImageElement | null, sw: (typeof SWATCHES)[Swatch]) {
  const f = facts(d);
  const M = 48, X = M + 44, maxW = W - 2 * M - 88;
  ctx.fillStyle = C.case; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = sw.field;
  ctx.beginPath(); ctx.roundRect(M, M, W - 2 * M, H - 2 * M, 28); ctx.fill();
  ctx.save(); ctx.clip(); scanlines(ctx, M, M, W - 2 * M, H - 2 * M, sw.ink === C.paper ? 0.045 : 0.03); ctx.restore();

  ctx.fillStyle = C.case; ctx.fillRect(M, M, W - 2 * M, 150);
  brand(ctx, 60); ctx.fillStyle = C.paper; ctx.fillText("YouTube Wrapped", X, M + 98);
  plain(ctx, `400 40px ${OSD}`); ctx.fillStyle = C.sticker; ctx.textAlign = "right"; ctx.fillText(f.label, W - M - 44, M + 94); ctx.textAlign = "left";

  ctx.fillStyle = sw.ink;
  fit(ctx, f.plays, maxW, 300, (s) => brand(ctx, s)); ctx.fillText(f.plays, X, 470);
  plain(ctx, `400 34px ${OSD}`);
  ctx.fillText(ellipsize(ctx, `PLAYS · ${f.days} DAYS${f.streak ? ` · ${f.streak}-DAY STREAK` : ""}`, maxW), X, 540);

  let y = 600;
  if (o.archetype) {
    ctx.fillStyle = sw.accent;
    const words = d.archetype.name.split(" ");
    const lines = words.length > 2 ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")] : [d.archetype.name];
    const size = Math.min(...lines.map((l) => { let s = 0; fit(ctx, l, maxW, 120, (v) => { brand(ctx, v); s = v; }); return s; }));
    brand(ctx, size);
    for (const l of lines) { y += size * 0.95; ctx.fillText(l, X, y); }
    y += 40;
  }

  const lineH = 96;
  const labelH = 130 + (o.names ? f.top.length : 1) * lineH;
  rotated(ctx, X, y + 30, -1.2, () => {
    ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(8, 16, maxW - 120, labelH);
    ctx.fillStyle = C.paper; ctx.fillRect(0, 0, maxW - 120, labelH);
    plain(ctx, `400 28px ${OSD}`); ctx.fillStyle = C.mute; ctx.fillText("STARRING", 30, 58);
    plain(ctx, `400 68px ${HAND}`); ctx.fillStyle = C.case;
    if (o.names) f.top.forEach((c, i) => ctx.fillText(ellipsize(ctx, `${i + 1}  ${c.name}`, maxW - 180), 30, 150 + i * lineH));
    else ctx.fillText(`${f.top.length} creators, kept private`, 30, 150);
  });

  if (o.peak && f.peak) {
    const [day, time] = f.peak.split(" ");
    sticker(ctx, W - M - 150, H - M - 214, 130, sw.accent2 === sw.field ? C.sticker : sw.accent2, C.case, [["TIMER", 30], [day.toUpperCase(), 54], [time, 54]]);
  }
  if (pic && o.thumb) roundPicture(ctx, pic, X + 160, H - M - 270, 300, C.paper);

  plain(ctx, `400 28px ${OSD}`); ctx.fillStyle = sw.ink;
  ctx.fillText("MADE ON-DEVICE · UNOFFICIAL", X, H - M - 44);
  ctx.textAlign = "right"; ctx.fillText("BE KIND, REWIND", W - M - 44, H - M - 44); ctx.textAlign = "left";
}

function drawReceipt(ctx: Ctx, W: number, H: number, d: StoryData, o: CardOptions, pic: HTMLImageElement | null, sw: (typeof SWATCHES)[Swatch]) {
  const f = facts(d);
  ctx.fillStyle = sw.field; ctx.fillRect(0, 0, W, H);
  if (sw.field !== C.paper) scanlines(ctx, 0, 0, W, H, sw.ink === C.paper ? 0.04 : 0.025);

  // The receipt: thermal paper with a torn zigzag top and bottom.
  const PX = 130, PW = W - 2 * PX, PY = 110, PH = H - 230;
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

    const L = PX + 56, R = PX + PW - 56, mid = W / 2;
    const ink = "#16161c";
    let y = PY + 120;
    ctx.fillStyle = ink; ctx.textAlign = "center";
    brand(ctx, 58); ctx.fillText("YOUTUBE WRAPPED", mid, y);
    y += 56; plain(ctx, `400 28px ${OSD}`, 2); ctx.fillText("VIDEO RENTAL · EST. YOUR FIRST PLAY", mid, y);
    y += 44; ctx.fillText(`TAPE: ${f.label}`, mid, y);
    ctx.textAlign = "left";

    const rule = () => { y += 34; ctx.fillStyle = ink; for (let x = L; x < R; x += 22) ctx.fillRect(x, y, 12, 3); y += 22; };
    const line = (k: string, v: string, big = false) => {
      y += big ? 70 : 54;
      plain(ctx, `${big ? 800 : 600} ${big ? 40 : 34}px ${BODY}`); ctx.fillStyle = ink;
      ctx.fillText(k, L, y);
      ctx.textAlign = "right"; ctx.fillText(v, R, y); ctx.textAlign = "left";
    };

    rule();
    line("Plays", f.plays);
    line("Days you showed up", f.days);
    if (f.streak) line("Longest streak", `${f.streak} days`);
    if (o.peak && f.peak) line("Peak hour", f.peak);
    if (f.month) line("Best month", f.month);
    if (f.shorts) line("Shorts (est.)", num(f.shorts));
    if (f.ads) line("Ads sat through", num(f.ads));
    rule();

    y += 50; plain(ctx, `400 28px ${OSD}`, 2); ctx.fillStyle = C.mute; ctx.fillText("RENTED MOST", L, y);
    if (o.names) {
      f.top.forEach((c, i) => {
        y += 58; plain(ctx, `400 46px ${HAND}`); ctx.fillStyle = ink;
        ctx.fillText(ellipsize(ctx, `${i + 1}. ${c.name}`, R - L - 140), L, y);
        plain(ctx, `700 32px ${BODY}`); ctx.textAlign = "right"; ctx.fillText(`×${num(c.count)}`, R, y); ctx.textAlign = "left";
      });
    } else { y += 58; plain(ctx, `400 46px ${HAND}`); ctx.fillStyle = ink; ctx.fillText(`${f.top.length} creators, kept private`, L, y); }
    rule();

    if (o.archetype) {
      y += 60; plain(ctx, `400 28px ${OSD}`, 2); ctx.fillStyle = C.mute; ctx.fillText("GENRE", L, y);
      y += 84; ctx.fillStyle = ink; fit(ctx, d.archetype.name.toUpperCase(), R - L, 76, (s) => brand(ctx, s)); ctx.fillText(d.archetype.name.toUpperCase(), L, y);
    }
    line("TOTAL DUE", "$0.00", true);
    y += 40; plain(ctx, `600 26px ${BODY}`); ctx.fillStyle = C.mute; ctx.fillText("Paid in late nights. Made on-device. Unofficial.", L, y);

    // Barcode built from the play count, then the classic sign-off.
    const by = PY + PH - 200;
    let x = L; const seed = f.plays.replace(/\D/g, "") || "1";
    for (let i = 0; x < R; i++) { const w = 3 + (+seed[i % seed.length] % 4) * 3; ctx.fillStyle = ink; ctx.fillRect(x, by, w, 90); x += w + 6 + (i % 3) * 2; }
    ctx.textAlign = "center"; plain(ctx, `400 30px ${OSD}`, 3); ctx.fillText("BE KIND, REWIND", mid, by + 150); ctx.textAlign = "left";

    if (pic && o.thumb) roundPicture(ctx, pic, R - 70, PY + 330, 150, sw.field === C.paper ? C.case : sw.field);
  });
}

function drawScreen(ctx: Ctx, W: number, H: number, d: StoryData, o: CardOptions, pic: HTMLImageElement | null, sw: (typeof SWATCHES)[Swatch]) {
  const f = facts(d);
  ctx.fillStyle = C.case; ctx.fillRect(0, 0, W, H);
  // The TV: a rounded screen inside a dark bezel.
  const S = 56;
  ctx.fillStyle = sw.field;
  ctx.beginPath(); ctx.roundRect(S, S, W - 2 * S, H - 2 * S, 60); ctx.fill();
  ctx.save(); ctx.clip(); scanlines(ctx, S, S, W - 2 * S, H - 2 * S, sw.ink === C.paper ? 0.06 : 0.04);
  const glow = ctx.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, H * 0.7);
  glow.addColorStop(0, "rgba(255,255,255,0)"); glow.addColorStop(1, "rgba(0,0,0,0.28)");
  ctx.fillStyle = glow; ctx.fillRect(S, S, W - 2 * S, H - 2 * S); ctx.restore();

  const L = S + 70, R = W - S - 70;
  ctx.fillStyle = sw.ink;
  plain(ctx, `400 44px ${OSD}`, 2);
  ctx.fillText("PLAY ▶", L, S + 120);
  ctx.textAlign = "right"; ctx.fillText(`SP  ${f.label}`, R, S + 120); ctx.textAlign = "left";

  plain(ctx, `400 40px ${OSD}`, 2); ctx.fillText("TAPE COUNTER", L, S + 300);
  ctx.fillStyle = sw.ink; fit(ctx, f.plays, R - L, 300, (s) => brand(ctx, s)); ctx.fillText(f.plays, L, S + 560);
  plain(ctx, `400 40px ${OSD}`, 2); ctx.fillText("PLAYS", L, S + 630);

  // An OSD menu of the year.
  let y = S + 760;
  const row = (k: string, v: string, hot = false) => {
    plain(ctx, `400 46px ${OSD}`, 2);
    ctx.fillStyle = hot ? sw.accent : sw.ink;
    ctx.fillText(k, L, y);
    ctx.textAlign = "right"; ctx.fillText(v, R, y); ctx.textAlign = "left";
    ctx.fillStyle = sw.ink; ctx.globalAlpha = 0.35;
    for (let x = L + ctx.measureText(k).width + 30; x < R - ctx.measureText(v).width - 30; x += 22) ctx.fillRect(x, y - 12, 8, 8);
    ctx.globalAlpha = 1; y += 88;
  };
  row("DAYS", f.days);
  if (f.streak) row("STREAK", `${f.streak}D`, true);
  if (o.peak && f.peak) row("TIMER", f.peak.toUpperCase());
  if (f.month) row("BEST MO", f.month.toUpperCase().slice(0, 8));
  if (f.ads) row("ADS", num(f.ads));
  if (o.names && f.top[0]) row("NO. 1", "", true);
  if (o.names && f.top[0]) {
    y -= 20; ctx.fillStyle = sw.ink; fit(ctx, f.top[0].name, R - L - (pic && o.thumb ? 200 : 0), 84, (s) => plain(ctx, `400 ${s}px ${HAND}`));
    ctx.fillText(f.top[0].name, L, y + 40); y += 120;
  }
  if (pic && o.thumb) roundPicture(ctx, pic, R - 90, y - 150, 150, sw.ink);

  if (o.archetype) {
    y = Math.max(y + 40, H - S - 330);
    plain(ctx, `400 40px ${OSD}`, 2); ctx.fillStyle = sw.ink; ctx.fillText("GENRE", L, y);
    ctx.fillStyle = sw.accent; fit(ctx, d.archetype.name, R - L, 110, (s) => brand(ctx, s)); ctx.fillText(d.archetype.name, L, y + 120);
  }
  plain(ctx, `400 30px ${OSD}`, 2); ctx.fillStyle = sw.ink;
  ctx.fillText("YOUTUBE WRAPPED · UNOFFICIAL", L, H - S - 80);
}

function drawWide(ctx: Ctx, W: number, H: number, d: StoryData, o: CardOptions, pic: HTMLImageElement | null, sw: (typeof SWATCHES)[Swatch]) {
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
  ctx.fillStyle = C.case; brand(ctx, 120); ctx.fillText(f.plays, lx, Lb.y + 170);
  plain(ctx, `700 30px ${BODY}`); ctx.fillText(`plays · ${f.days} days${f.streak ? ` · ${f.streak}-day streak` : ""}`, lx, Lb.y + 220);
  if (o.archetype) { ctx.fillStyle = sw.field === C.paper || sw.field === C.sticker ? C.signal : sw.field; fit(ctx, d.archetype.name, 520, 44, (s) => brand(ctx, s)); ctx.fillText(d.archetype.name, lx, Lb.y + 268); }

  const rx = Lb.x + Lb.w - 420;
  if (o.names) {
    plain(ctx, `400 22px ${OSD}`, 2); ctx.fillStyle = C.mute; ctx.fillText("STARRING", rx, Lb.y + 50);
    plain(ctx, `400 38px ${HAND}`); ctx.fillStyle = C.case;
    f.top.slice(0, 4).forEach((c, i) => ctx.fillText(ellipsize(ctx, `${i + 1} ${c.name}`, 390), rx, Lb.y + 100 + i * 48));
  }
  if (pic && o.thumb) roundPicture(ctx, pic, rx - 90, Lb.y + 150, 120, C.case);

  // Window with two reels.
  const wy = Lb.y + Lb.h + 40, ww = 520, wx = B.x + (B.w - ww) / 2;
  ctx.fillStyle = "#1b1b22"; ctx.beginPath(); ctx.roundRect(wx, wy, ww, 150, 14); ctx.fill();
  for (const cx of [wx + 120, wx + ww - 120]) {
    ctx.fillStyle = "#2c2c34"; ctx.beginPath(); ctx.arc(cx, wy + 75, 56, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.paper; ctx.beginPath(); ctx.arc(cx, wy + 75, 20, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = "#3a2a1a"; ctx.fillRect(wx + 176, wy + 66, ww - 352, 18);
  if (o.peak && f.peak) { plain(ctx, `400 26px ${OSD}`, 2); ctx.fillStyle = C.sticker; ctx.fillText(`TIMER ${f.peak.toUpperCase()}`, B.x + 40, wy + 140); }
  plain(ctx, `400 22px ${OSD}`, 2); ctx.fillStyle = C.paper; ctx.textAlign = "right"; ctx.fillText("UNOFFICIAL · MADE ON-DEVICE", B.x + B.w - 40, wy + 140); ctx.textAlign = "left";
}

const RENDERERS: Record<CardStyle, typeof drawCase> = { case: drawCase, receipt: drawReceipt, screen: drawScreen, wide: drawWide };

export function drawCard(canvas: HTMLCanvasElement, d: StoryData, o: CardOptions, pic: HTMLImageElement | null, style: CardStyle = "case", swatch: Swatch = "signal") {
  const spec = STYLES.find((s) => s.id === style)!;
  canvas.width = spec.w;
  canvas.height = spec.h;
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "alphabetic";
  ctx.direction = "ltr";
  RENDERERS[style](ctx, spec.w, spec.h, d, o, pic, SWATCHES[swatch]);
  if (d.demo) {
    // Each style has one empty spot for the stamp, away from the numbers and names.
    const spot: Record<CardStyle, [number, number]> = {
      case: [270, spec.h - 330],
      receipt: [spec.w / 2, spec.h - 52],
      screen: [spec.w - 260, 250],
      wide: [585, 200],
    };
    const sw = SWATCHES[swatch];
    const color = style === "wide" ? C.label : style === "receipt" ? (sw.field === C.label ? C.case : C.label) : sw.accent2 === sw.field ? C.case : sw.accent2;
    demoStamp(ctx, spot[style][0], spot[style][1], color);
  }
}
