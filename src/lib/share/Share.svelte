<script lang="ts">
  import { drawCard, ensureFonts, loadImage, toBlob, SITE, STYLES, SWATCHES, type CardOptions, type CardStyle, type Pictures, type Swatch } from "./card";
  import { thumbUrl, type Scope, type StoryData } from "../story/slides";

  let {
    data, demo = false, years, scope, onBack, onReplay, onScope, onEject,
  }: {
    data: StoryData; demo?: boolean; years: number[]; scope: Scope;
    onBack: () => void; onReplay: () => void; onScope: (s: Scope) => void; onEject: () => void;
  } = $props();

  let canvas: HTMLCanvasElement;
  let opts = $state<CardOptions>({ names: true, archetype: true, peak: true, pictures: true });
  let style = $state<CardStyle>("case");
  let swatch = $state<Swatch>("signal");
  let ready = $state(false);
  let status = $state("");
  let spec = $derived(STYLES.find((s) => s.id === style)!);
  let index = $derived(STYLES.findIndex((s) => s.id === style));
  const filename = $derived(`youtube-wrapped-${data.label.replace(" ", "-")}-${style}.png`);
  const canShareFiles = typeof navigator !== "undefined" && typeof navigator.canShare === "function";
  const title = $derived(data.scope === "all" ? "Your all time, wrapped" : `Your ${data.label}, wrapped`);

  // Only when the viewer chose pictures: the number one creator's channel picture (from our
  // relay, which sees only the channel ID) and their most-played video's thumbnail.
  const RELAY = import.meta.env.VITE_CHANNEL_RELAY as string | undefined;
  const top = data.report.topChannels[0];
  const channelId = (top?.url ?? top?.key)?.match(/\/channel\/(UC[A-Za-z0-9_-]{22})/)?.[1];
  const pictures: Promise<Pictures> = data.thumbs
    ? Promise.all([
        RELAY && channelId ? loadImage(`${RELAY}/v1/avatar/${channelId}`) : Promise.resolve(null),
        top?.video?.id ? loadImage(thumbUrl(top.video.id)) : Promise.resolve(null),
      ]).then(([logo, thumb]) => ({ logo, thumb }))
    : Promise.resolve({ logo: null, thumb: null });

  $effect(() => {
    const o = { ...opts };
    const st = style;
    const sw = swatch;
    Promise.all([ensureFonts(), pictures]).then(([, pics]) => {
      drawCard(canvas, data, o, pics, st, sw);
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
  function onKey(e: KeyboardEvent) {
    if (e.key === "ArrowLeft") step(-1);
    else if (e.key === "ArrowRight") step(1);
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
      await navigator.share({ files: [file], title: `My ${data.label} on YouTube`, text: `${data.archetype.name}. Wrap your own: https://${SITE}/` });
      status = "Shared.";
    } catch {
      status = "";
    }
  }

  const TOGGLES: { key: keyof CardOptions; label: string }[] = [
    { key: "names", label: "Creator names" },
    { key: "archetype", label: "Your genre" },
    { key: "peak", label: "Peak hour" },
    { key: "pictures", label: "Pictures" },
  ];
  const others = $derived<Scope[]>([...years, "all" as const].filter((y) => y !== scope));
</script>

<section class="share f-case" aria-labelledby="share-title">
  <header class="bar">
    <button class="back" onclick={onBack} aria-label="Back to the story">
      <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true"><path d="M11 3L5 9l6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
      <span class="osd">Story</span>
    </button>
    <h1 id="share-title" class="brand">{title}</h1>
  </header>

  <div class="layout">
    <div class="stage-col">
      <div class="stage-row">
        <button class="arrow" onclick={() => step(-1)} aria-label="Previous card style">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M11 3L5 9l6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </button>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="preview" class:ready class:wide={style === "wide"} style:aspect-ratio="{spec.w} / {spec.h}"
          onpointerdown={onDown} onpointerup={onUp} onkeydown={onKey} tabindex="0"
          role="group" aria-roledescription="carousel" aria-label="Card styles, use arrow keys to switch">
          <canvas bind:this={canvas} role="img" aria-label="Your {spec.name} card for {data.label}: {data.report.totals.videos} plays, {data.archetype.name}"></canvas>
        </div>
        <button class="arrow" onclick={() => step(1)} aria-label="Next card style">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M7 3l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </button>
      </div>
      <div class="style-name">
        <p class="brand" aria-live="polite">{spec.name}</p>
        <div class="dots" role="tablist" aria-label="Card style">
          {#each STYLES as s}<button role="tab" aria-selected={s.id === style} aria-label={s.name} class:on={s.id === style} onclick={() => (style = s.id)}><i></i></button>{/each}
        </div>
        <p class="size">{spec.w > spec.h ? "For posts and link previews" : "For Stories"} · {spec.w} × {spec.h}</p>
      </div>
    </div>

    <div class="controls">
      <fieldset class="swatches">
        <legend class="osd">Colour <span>{SWATCHES[swatch].name}</span></legend>
        <div class="sw-row">
          {#each Object.entries(SWATCHES) as [id, s]}
            <label class="sw" style:--c={s.field} class:on={swatch === id}>
              <input type="radio" name="swatch" value={id} bind:group={swatch} class="vh" />
              <span class="vh">{s.name}</span>
            </label>
          {/each}
        </div>
      </fieldset>

      <fieldset class="chips">
        <legend class="osd">On the card</legend>
        <div class="chip-row">
          {#each TOGGLES as t}
            <button class="chip" aria-pressed={opts[t.key]} onclick={() => (opts[t.key] = !opts[t.key])}>
              <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
              {t.label}
            </button>
          {/each}
        </div>
      </fieldset>

      <div class="actions">
        {#if canShareFiles}<button class="primary" onclick={share} disabled={!ready}>Share card</button>{/if}
        <button class={canShareFiles ? "secondary" : "primary"} onclick={save} disabled={!ready}>Save image</button>
      </div>
      <p class="status" aria-live="polite">{status}</p>

      <nav class="more" aria-label="More">
        <button class="link" onclick={onReplay}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.6-3.7M3 2v3h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
          Watch the story again
        </button>
        {#if others.length}
          <div class="years">
            <span class="osd">Other tapes</span>
            {#each others as y}<button class="year" onclick={() => onScope(y)}>{y === "all" ? "All time" : y}</button>{/each}
          </div>
        {/if}
        <button class="link eject" onclick={onEject}>{demo ? "Wrap your own history" : "Eject tape"}</button>
      </nav>
    </div>
  </div>
</section>

<style>
  .share {
    position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain;
    display: flex; flex-direction: column; gap: 12px;
    padding: max(14px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(22px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
  }
  .bar { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 12px; }
  .bar h1 { font-size: clamp(22px, 6.4cqi, 34px); line-height: 1; margin: 0; color: var(--paper); overflow-wrap: anywhere; }
  .back {
    display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 14px 0 10px;
    background: var(--case-2); color: var(--paper); border: 0; border-radius: 22px; font-size: 13px;
  }
  .layout { display: flex; flex-direction: column; gap: 16px; flex: 1 0 auto; }
  .stage-col { display: grid; gap: 10px; }
  .stage-row { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; align-items: center; gap: 4px; }
  .arrow { width: 44px; height: 44px; border-radius: 50%; border: 0; background: var(--case-2); color: var(--paper); display: grid; place-items: center; }
  .arrow:hover { background: #2a2a33; }
  .preview {
    justify-self: center; height: min(58cqh, 520px); max-width: 100%;
    background: var(--case-2); border-radius: 12px; overflow: hidden;
    box-shadow: 0 18px 40px rgb(0 0 0 / 0.5); touch-action: pan-y; cursor: grab;
  }
  .preview:focus-visible { outline: 3px solid var(--sticker); outline-offset: 4px; }
  .preview.wide { height: auto; width: 100%; }
  .preview canvas { width: 100%; height: 100%; display: block; opacity: 0; transition: opacity 0.25s; }
  .preview.ready canvas { opacity: 1; }
  .style-name { display: grid; justify-items: center; gap: 4px; }
  .style-name .brand { font-size: 24px; color: var(--sticker); margin: 0; }
  .size { font-size: 14px; font-weight: 600; color: rgb(247 247 242 / 0.8); margin: 0; }
  .dots { display: flex; }
  .dots button { width: 32px; height: 32px; border: 0; background: none; display: grid; place-items: center; padding: 0; }
  .dots i { width: 8px; height: 8px; border-radius: 4px; background: rgb(255 255 255 / 0.45); transition: width 0.2s; }
  .dots button.on i { background: var(--sticker); width: 22px; }

  .controls { display: grid; gap: 16px; align-content: start; }
  fieldset { border: 0; padding: 0; margin: 0; min-inline-size: 0; }
  legend { font-size: 12px; margin-bottom: 8px; color: rgb(247 247 242 / 0.85); }
  legend span { color: var(--sticker); margin-inline-start: 6px; }
  .sw-row { display: flex; gap: 8px; flex-wrap: wrap; }
  .sw { width: 44px; height: 44px; border-radius: 50%; background: var(--c); cursor: pointer; box-shadow: inset 0 0 0 2px rgb(255 255 255 / 0.35); transition: transform 0.15s; position: relative; }
  .sw.on { box-shadow: 0 0 0 3px var(--case), 0 0 0 6px var(--sticker); }
  .sw:has(input:focus-visible) { outline: 3px solid var(--sticker); outline-offset: 6px; }
  .chip-row { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip {
    display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 14px;
    border-radius: 22px; border: 2px solid rgb(247 247 242 / 0.4); background: none; color: var(--paper);
    font-size: 15px; font-weight: 700;
  }
  .chip svg { opacity: 0; width: 0; transition: width 0.15s, opacity 0.15s; }
  .chip[aria-pressed="true"] { background: var(--paper); color: var(--case); border-color: var(--paper); }
  .chip[aria-pressed="true"] svg { opacity: 1; width: 14px; }
  .actions { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); gap: 10px; }
  .actions button {
    min-height: 56px; border-radius: 12px;
    font-family: var(--f-brand); font-style: italic; font-weight: 900; font-stretch: 115%; font-size: 20px;
  }
  .actions button:disabled { opacity: 0.5; cursor: progress; }
  .primary { background: var(--sticker); color: var(--case); border: 0; }
  .secondary { background: none; color: var(--paper); border: 2px solid var(--paper); }
  .status { text-align: center; font-size: 14px; font-weight: 600; min-height: 1.3em; color: var(--sticker); margin: -8px 0 0; }
  .more { display: grid; gap: 10px; border-top: 1px solid rgb(247 247 242 / 0.18); padding-top: 14px; }
  .link {
    display: inline-flex; align-items: center; gap: 8px; min-height: 44px; justify-self: start;
    background: none; border: 0; color: var(--paper); font-size: 16px; font-weight: 700; padding: 0;
    text-decoration: underline; text-underline-offset: 4px; text-decoration-thickness: 2px;
  }
  .eject { color: var(--sticker); }
  .years { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .years .osd { font-size: 12px; margin-inline-end: 4px; color: rgb(247 247 242 / 0.85); }
  .year { min-height: 44px; min-width: 64px; padding: 0 14px; border-radius: 8px; border: 0; background: var(--case-2); color: var(--paper); font-family: var(--f-brand); font-style: italic; font-weight: 900; font-size: 18px; }
  .year:hover, .arrow:hover, .back:hover { background: #2a2a33; }

  @container (min-width: 820px) {
    .share { padding: 28px 40px; }
    .layout { flex-direction: row; align-items: center; gap: 48px; }
    .stage-col { flex: 1 1 0; min-width: 0; }
    .controls { flex: 0 0 340px; }
    .preview { height: min(72cqh, 640px); }
  }
  @container (max-height: 640px) and (max-width: 819px) {
    .preview { height: 50cqh; }
  }
</style>
