// Saves what is on screen as a PNG, on the device. The node is cloned with its computed
// styles inlined, pictures and fonts are embedded as data URLs, and the result is drawn
// through an SVG foreignObject onto a canvas. Only same-origin and CORS-enabled images
// (the relay, i.ytimg.com) can be embedded; anything else is left out.

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });

async function fetchData(url: string) {
  try {
    const res = await fetch(url, { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer" });
    return res.ok ? await toDataUrl(await res.blob()) : null;
  } catch {
    return null;
  }
}

let fontCss: Promise<string> | null = null;
/** The page's own @font-face rules with their files embedded, read once. */
function fonts() {
  fontCss ??= (async () => {
    const rules: string[] = [];
    for (const sheet of [...document.styleSheets]) {
      let list: CSSRuleList;
      try { list = sheet.cssRules; } catch { continue; }
      for (const rule of [...list]) if (rule instanceof CSSFontFaceRule) rules.push(rule.cssText);
    }
    const out: string[] = [];
    for (const css of rules) {
      // Keep only the woff2 source; it is what every current browser uses.
      const url = css.match(/url\("?([^")]+\.woff2)"?\)/)?.[1];
      if (!url) continue;
      const data = await fetchData(new URL(url, location.href).href);
      if (data) out.push(css.replace(/src:[^;]+;/, `src: url(${data}) format("woff2");`));
    }
    return out.join("\n");
  })();
  return fontCss;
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

  await Promise.all(
    [...copy.querySelectorAll("img")].map(async (img) => {
      const data = img.src.startsWith("data:") ? img.src : await fetchData(img.src);
      if (data) img.src = data;
      else img.remove();
      img.removeAttribute("srcset");
      img.removeAttribute("loading");
    }),
  );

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
