<script lang="ts">
  import { drawCard, ensureFonts, loadImage, toBlob, STYLES, SWATCHES, type CardOptions, type CardStyle, type Swatch } from "./card";
  import { thumbUrl, type StoryData } from "../story/slides";

  let { data, onBack }: { data: StoryData; onBack: () => void } = $props();

  let canvas: HTMLCanvasElement;
  let opts = $state<CardOptions>({ names: true, archetype: true, peak: true, thumb: true });
  let style = $state<CardStyle>("case");
  let swatch = $state<Swatch>("signal");
  let ready = $state(false);
  let status = $state("");
  let spec = $derived(STYLES.find((s) => s.id === style)!);
  let index = $derived(STYLES.findIndex((s) => s.id === style));
  const filename = $derived(`youtube-wrapped-${data.label.replace(" ", "-")}-${style}.png`);
  const canShareFiles = typeof navigator !== "undefined" && typeof navigator.canShare === "function";

  // Only when the viewer chose pictures: the top creator's channel picture from our
  // relay, or else their most-played video's thumbnail.
  const RELAY = import.meta.env.VITE_CHANNEL_RELAY as string | undefined;
  const top = data.report.topChannels[0];
  const topVideo = top?.video?.id;
  const channelId = (top?.url ?? top?.key)?.match(/\/channel\/(UC[A-Za-z0-9_-]{22})/)?.[1];
  const picture = !data.thumbs || data.demo
    ? Promise.resolve(null)
    : (RELAY && channelId ? loadImage(`${RELAY}/v1/avatar/${channelId}`) : Promise.resolve(null)).then(
        (img) => img ?? (topVideo ? loadImage(thumbUrl(topVideo)) : null),
      );
  let hasPicture = $state(false);
  picture.then((p) => (hasPicture = !!p));

  $effect(() => {
    const o = { ...opts };
    const st = style;
    const sw = swatch;
    Promise.all([ensureFonts(), picture]).then(([, img]) => {
      drawCard(canvas, data, o, img, st, sw);
      ready = true;
    });
  });

  function step(by: number) {
    style = STYLES[(index + by + STYLES.length) % STYLES.length].id;
  }

  // Swipe between styles on the preview.
  let startX: number | null = null;
  function onDown(e: PointerEvent) { startX = e.clientX; }
  function onUp(e: PointerEvent) {
    if (startX != null && Math.abs(e.clientX - startX) > 40) step(e.clientX < startX ? 1 : -1);
    startX = null;
  }

  async function save() {
    const blob = await toBlob(canvas);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    status = "Saved to your downloads.";
  }

  async function share() {
    const blob = await toBlob(canvas);
    const file = new File([blob], filename, { type: "image/png" });
    if (!navigator.canShare?.({ files: [file] })) return save();
    try {
      await navigator.share({ files: [file], title: `My ${data.label} on YouTube` });
      status = "Shared.";
    } catch {
      status = "";
    }
  }
</script>

<section class="share f-case" aria-labelledby="share-title">
  <header class="osd bar">
    <button class="back osd" onclick={onBack}>Back</button>
    <span>Your card · {data.label}</span>
  </header>

  <div class="stage-row">
    <button class="arrow" onclick={() => step(-1)} aria-label="Previous style">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M11 3L5 9l6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    <div class="preview" class:ready class:wide={style === "wide"} style:aspect-ratio="{spec.w} / {spec.h}" onpointerdown={onDown} onpointerup={onUp} role="group" aria-roledescription="card style" aria-label="{spec.name}, style {index + 1} of {STYLES.length}">
      <canvas bind:this={canvas} aria-label="Preview of your {spec.name} card"></canvas>
    </div>
    <button class="arrow" onclick={() => step(1)} aria-label="Next style">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M7 3l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
  </div>

  <div class="style-name">
    <p class="brand">{spec.name}</p>
    <div class="dots" aria-hidden="true">{#each STYLES as s}<i class:on={s.id === style}></i>{/each}</div>
    <p class="size">{spec.w} × {spec.h}{spec.w > spec.h ? " · for posts and links" : " · for Stories"}</p>
  </div>

  <fieldset class="swatches">
    <legend class="vh">Colour</legend>
    {#each Object.entries(SWATCHES) as [id, s]}
      <label class="sw" title={s.name} style:--c={s.field} class:on={swatch === id}>
        <input type="radio" name="swatch" value={id} bind:group={swatch} class="vh" />
        <span class="vh">{s.name}</span>
      </label>
    {/each}
  </fieldset>

  <fieldset class="opts">
    <legend class="vh">What the card shows</legend>
    <label><input type="checkbox" bind:checked={opts.names} /> Creator names</label>
    <label><input type="checkbox" bind:checked={opts.archetype} /> Your genre</label>
    <label><input type="checkbox" bind:checked={opts.peak} /> Peak hour</label>
    {#if hasPicture}<label><input type="checkbox" bind:checked={opts.thumb} /> Creator picture</label>{/if}
  </fieldset>

  <div class="actions">
    {#if canShareFiles}<button class="primary" onclick={share} disabled={!ready}>Share</button>{/if}
    <button class={canShareFiles ? "secondary" : "primary"} onclick={save} disabled={!ready}>Save image</button>
  </div>
  <p class="status" aria-live="polite">{status}</p>
</section>

<style>
  .share {
    position: absolute; inset: 0; overflow-y: auto;
    display: flex; flex-direction: column; gap: 14px;
    padding: 18px 16px 22px;
  }
  .bar { display: flex; justify-content: space-between; align-items: center; font-size: 13px; padding-inline: 4px; }
  .back { background: none; border: 1.5px solid currentColor; border-radius: 4px; padding: 6px 10px; font-size: 12px; }
  .stage-row { display: grid; grid-template-columns: 40px minmax(0, 1fr) 40px; align-items: center; gap: 6px; flex: 1 1 auto; min-height: 0; }
  .arrow { width: 40px; height: 40px; border-radius: 50%; border: 0; background: var(--case-2); color: var(--paper); display: grid; place-items: center; }
  .arrow:hover { background: #2a2a33; }
  .preview {
    justify-self: center; max-height: 100%; height: min(52vh, 440px); max-width: 100%;
    background: var(--case-2); border-radius: 10px; overflow: hidden;
    box-shadow: 0 16px 36px rgb(0 0 0 / 0.5); touch-action: pan-y; cursor: grab;
  }
  .preview.wide { height: auto; width: 100%; }
  .preview canvas { width: 100%; height: 100%; display: block; opacity: 0; transition: opacity 0.25s; }
  .preview.ready canvas { opacity: 1; }
  .style-name { display: grid; justify-items: center; gap: 6px; }
  .style-name .brand { font-size: 26px; color: var(--sticker); }
  .size { font-size: 13px; font-weight: 600; opacity: 0.75; }
  .dots { display: flex; gap: 6px; }
  .dots i { width: 7px; height: 7px; border-radius: 50%; background: rgb(255 255 255 / 0.3); }
  .dots i.on { background: var(--sticker); width: 20px; border-radius: 4px; }
  .swatches { border: 0; padding: 0; margin: 0; display: flex; gap: 12px; justify-content: center; }
  .sw { width: 34px; height: 34px; border-radius: 50%; background: var(--c); cursor: pointer; box-shadow: 0 0 0 2px rgb(255 255 255 / 0.25); transition: box-shadow 0.15s, transform 0.15s; }
  .sw.on { box-shadow: 0 0 0 3px var(--case), 0 0 0 5px var(--sticker); transform: scale(1.08); }
  .sw:has(input:focus-visible) { outline: 3px solid var(--sticker); outline-offset: 4px; }
  .opts { border: 0; padding: 0; margin: 0; display: flex; flex-wrap: wrap; gap: 4px 16px; justify-content: center; }
  .opts label { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 600; min-height: 40px; }
  .opts input { width: 20px; height: 20px; accent-color: var(--sticker); }
  .actions { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); gap: 10px; }
  .actions button {
    min-height: 56px; border: 0; border-radius: 10px;
    font-family: var(--f-brand); font-style: italic; font-weight: 900; font-stretch: 115%; font-size: 20px;
  }
  .actions button:disabled { opacity: 0.5; cursor: progress; }
  .primary { background: var(--sticker); color: var(--case); }
  .secondary { background: var(--case-2); color: var(--paper); }
  .status { text-align: center; font-size: 14px; font-weight: 600; min-height: 1.3em; color: var(--sticker); }
</style>
