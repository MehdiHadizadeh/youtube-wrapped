// Saves what is on screen as a PNG, on the device. The node is cloned with its computed
// styles inlined, pictures and fonts are embedded as data URLs, and the result is drawn
// through an SVG foreignObject onto a canvas. The page may not fetch anything
// (connect-src 'none'), so pictures are copied from the ones already on screen and the
// font files come from chunks bundled with the app, loaded only when someone saves.

// Font files as data URLs, keyed by file name. Vite turns each into its own small chunk.
const FONT_FILES = import.meta.glob(
  [
    "/node_modules/@fontsource-variable/archivo/files/*-wdth-*.woff2",
    "/node_modules/@fontsource-variable/vazirmatn/files/*.woff2",
    "/node_modules/@fontsource/silkscreen/files/*-latin-*.woff2",
    "/node_modules/@fontsource/gochi-hand/files/*-latin-*.woff2",
    "/node_modules/@fontsource/bowlby-one/files/*-latin-*.woff2",
  ],
  { query: "?inline", import: "default" },
) as Record<string, () => Promise<string>>;
const byName = new Map(Object.entries(FONT_FILES).map(([path, load]) => [path.split("/").pop()!.replace(/\.woff2$/, ""), load]));

let fontCss: Promise<string> | null = null;
/** The page's own @font-face rules, each pointing at its embedded file. */
function fonts() {
  fontCss ??= (async () => {
    const out: string[] = [];
    for (const sheet of [...document.styleSheets]) {
      let list: CSSRuleList;
      try { list = sheet.cssRules; } catch { continue; }
      for (const rule of [...list]) {
        if (!(rule instanceof CSSFontFaceRule)) continue;
        const file = rule.cssText.match(/url\("?([^")]+\.woff2)/)?.[1]?.split("/").pop()?.replace(/\.woff2.*$/, "");
        if (!file || /cyrillic|greek|vietnamese/.test(file)) continue;
        // Built files carry a hash after the original name; find the original by prefix.
        const name = [...byName.keys()].find((n) => file === n || file.startsWith(n + "-"));
        const data = name ? await byName.get(name)!() : null;
        if (data) out.push(rule.cssText.replace(/src:[^;]+;/, `src: url(${data}) format("woff2");`));
      }
    }
    return out.join("\n");
  })();
  return fontCss;
}

/** A loaded picture as a data URL, or null if it can't be read (not loaded, or no CORS). */
function pictureData(img: HTMLImageElement) {
  if (!img.complete || !img.naturalWidth) return null;
  try {
    const c = document.createElement("canvas");
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    c.getContext("2d")!.drawImage(img, 0, 0);
    return c.toDataURL("image/jpeg", 0.9);
  } catch {
    return null;
  }
}

function inline(src: Element, dst: Element) {
  const cs = getComputedStyle(src);
  let text = "";
  for (let i = 0; i < cs.length; i++) {
    const k = cs[i];
    text += `${k}:${cs.getPropertyValue(k)};`;
  }
  // Animations would replay or freeze mid-way in the copy.
  text += "animation:none;transition:none;";
  (dst as HTMLElement).setAttribute("style", text);
  const a = src.children, b = dst.children;
  for (let i = 0; i < a.length; i++) inline(a[i], b[i]);
}

/** Renders `node` to a PNG blob at `scale` times its on-screen size. */
export async function snap(node: HTMLElement, scale = 3): Promise<Blob> {
  // Jump entrance animations to their end, so the copy shows the settled slide.
  for (const anim of node.getAnimations({ subtree: true })) {
    try { anim.finish(); } catch { /* endless animations cannot finish; they stay as they are */ }
  }
  const { width, height } = node.getBoundingClientRect();
  const copy = node.cloneNode(true) as HTMLElement;
  inline(node, copy);
  copy.style.margin = "0";
  copy.style.position = "relative";
  copy.style.inset = "auto";
  copy.style.width = `${width}px`;
  copy.style.height = `${height}px`;
  copy.style.transform = "none";

  // Controls make no sense in a picture.
  copy.querySelectorAll("button").forEach((b) => b.remove());
  const originals = [...node.querySelectorAll("img")];
  [...copy.querySelectorAll("img")].forEach((img, i) => {
    const data = pictureData(originals[i]);
    if (data) img.src = data;
    else img.remove();
    img.removeAttribute("srcset");
    img.removeAttribute("loading");
  });

  const css = await fonts();
  const xml = new XMLSerializer().serializeToString(copy);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>${css}</style>${xml}</div></foreignObject></svg>`;
  const img = new Image();
  img.decoding = "sync";
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, width, height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
}

/** Shares the image where the device can, otherwise downloads it. */
export async function shareOrSave(blob: Blob, filename: string, text: string) {
  const file = new File([blob], filename, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return "Shared.";
    } catch {
      return "";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "Saved to your downloads.";
}
