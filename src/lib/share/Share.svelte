<script lang="ts">
  import { drawCard, ensureFonts, loadImage, toBlob, statsFor, SITE, STYLES, SWATCHES, type CardOptions, type CardStyle, type Pictures, type Swatch } from "./card";
  import RepoLink from "../ui/RepoLink.svelte";
  import { thumbUrl, type Scope, type StoryData } from "../story/slides";

  let {
    data, demo = false, years, scope, onBack, onReplay, onScope, onEject,
  }: {
    data: StoryData; demo?: boolean; years: number[]; scope: Scope;
    onBack: () => void; onReplay: () => void; onScope: (s: Scope) => void; onEject: () => void;
  } = $props();

  let canvas: HTMLCanvasElement;
  // Pictures follow the choice made before the story; genre and peak hour are always on.
  let opts = $state<CardOptions>({ names: true, archetype: true, peak: true, pictures: data.thumbs, stat: "plays" });
  let style = $state<CardStyle>("top5");
  const stats = statsFor(data);
  let swatch = $state<Swatch>("signal");
  let ready = $state(false);
  let status = $state("");
  let spec = $derived(STYLES.find((s) => s.id === style)!);
  let index = $derived(STYLES.findIndex((s) => s.id === style));
  const filename = $derived(`youtube-wrapped-${data.label.replace(" ", "-")}-${style}.png`);
  const canShareFiles = typeof navigator !== "undefined" && typeof navigator.canShare === "function";
  const title = $derived(data.scope === "all" ? "Your all time, wrapped" : `Your ${data.label}, wrapped`);

  // Only when the viewer chose pictures: the top five's channel pictures (from our relay,
  // which sees only channel IDs) and the number one's most-played video thumbnail.
  const RELAY = import.meta.env.VITE_CHANNEL_RELAY as string | undefined;
  const five = data.report.topChannels.slice(0, 5);
  const top = five[0];
  const logoOf = (c: (typeof five)[number]) => {
    const id = (c.url ?? c.key)?.match(/\/channel\/(UC[A-Za-z0-9_-]{22})/)?.[1];
    return RELAY && id ? loadImage(`${RELAY}/v1/avatar/${id}`) : Promise.resolve(null);
  };
  const pictures: Promise<Pictures> = data.thumbs
    ? Promise.all([
        Promise.all(five.map(logoOf)),
        top?.video?.id ? loadImage(thumbUrl(top.video.id)) : Promise.resolve(null),
      ]).then(([logos, thumb]) => ({ logos, thumb }))
    : Promise.resolve({ logos: [], thumb: null });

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
        <!-- The frame keeps one size for every style, so the controls below never move. -->
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="frame" onpointerdown={onDown} onpointerup={onUp} onkeydown={onKey} tabindex="0"
          role="group" aria-roledescription="carousel" aria-label="Card styles, use arrow keys to switch">
          <canvas bind:this={canvas} class:ready style:aspect-ratio="{spec.w} / {spec.h}" role="img" aria-label="Your {spec.name} card for {data.label}: {data.report.totals.videos} plays, {data.archetype.name}"></canvas>
        </div>
        <button class="arrow" onclick={() => step(1)} aria-label="Next card style">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M7 3l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>
        </button>
      </div>
      <div class="style-name">
        <p class="brand" aria-live="polite">{spec.name}</p>
        <p class="size">{spec.w > spec.h ? "Post" : "Story"} · {spec.w}×{spec.h}</p>
        <div class="dots" role="tablist" aria-label="Card style">
          {#each STYLES as s}<button role="tab" aria-selected={s.id === style} aria-label={s.name} class:on={s.id === style} onclick={() => (style = s.id)}><i></i></button>{/each}
        </div>
      </div>
    </div>

    <div class="controls">
      <fieldset>
        <legend class="osd">Colour <span>{SWATCHES[swatch].name}</span></legend>
        <div class="row">
          {#each Object.entries(SWATCHES) as [id, s]}
            <label class="sw" style:--c={s.field} class:on={swatch === id}>
              <input type="radio" name="swatch" value={id} bind:group={swatch} class="vh" />
              <span class="vh">{s.name}</span>
            </label>
          {/each}
        </div>
      </fieldset>

      {#if stats.length > 1}
        <fieldset>
          <legend class="osd">Big number</legend>
          <div class="row seg">
            {#each stats as st}
              <label class="chip" class:on={opts.stat === st.id}>
                <input type="radio" name="stat" value={st.id} bind:group={opts.stat} class="vh" />{st.label}
              </label>
            {/each}
          </div>
        </fieldset>
      {/if}

      <div class="actions">
        {#if canShareFiles}<button class="primary" onclick={share} disabled={!ready}>Share card</button>{/if}
        <button class={canShareFiles ? "secondary" : "primary"} onclick={save} disabled={!ready}>Save image</button>
      </div>
      <p class="status" aria-live="polite">{status}</p>

      <nav class="more" aria-label="More">
        {#if others.length}
          <div class="years">
            <span class="osd">Other tapes</span>
            {#each others as y}<button class="year" onclick={() => onScope(y)}>{y === "all" ? "All time" : y}</button>{/each}
          </div>
        {/if}
        <div class="pair">
          <button class="ghost" onclick={onReplay}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8a5 5 0 1 0 1.6-3.7M3 2v3h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
            Watch again
          </button>
          <button class="ghost eject" onclick={onEject}>
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3l5 6H3zM3 11.5h10V13H3z" fill="currentColor" /></svg>
            {demo ? "Wrap your own" : "Eject tape"}
          </button>
        </div>
      </nav>
      <p class="osd src"><span>Made on your device</span><RepoLink /></p>
    </div>
  </div>
</section>

<style>
  .share {
    position: absolute; inset: 0; overflow-y: auto; overscroll-behavior: contain;
    display: flex; flex-direction: column; gap: 12px;
    padding: max(14px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(20px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
  }
  .bar { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 12px; }
  .bar h1 { font-size: clamp(22px, 6.4cqi, 34px); line-height: 1; margin: 0; color: var(--paper); overflow-wrap: anywhere; }
  .back {
    display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 14px 0 10px;
    background: var(--case-2); color: var(--paper); border: 0; border-radius: 22px; font-size: 13px;
  }
  .layout { display: flex; flex-direction: column; gap: 14px; flex: 1 0 auto; }
  .stage-col { display: grid; gap: 8px; }
  .stage-row { display: grid; grid-template-columns: 40px minmax(0, 1fr) 40px; align-items: center; gap: 4px; }
  .arrow { width: 40px; height: 40px; border-radius: 50%; border: 0; background: var(--case-2); color: var(--paper); display: grid; place-items: center; }
  /* Flex, not grid: a percentage max-height needs the frame's definite height. */
  .frame {
    height: min(56cqh, 520px); display: flex; align-items: center; justify-content: center; min-width: 0;
    touch-action: pan-y; cursor: grab; border-radius: 12px;
  }
  .frame:focus-visible { outline: 3px solid var(--sticker); outline-offset: 4px; }
  .frame canvas {
    display: block; max-width: 100%; max-height: 100%; width: auto; height: auto;
    border-radius: 10px; background: var(--case-2); box-shadow: 0 18px 40px rgb(0 0 0 / 0.5);
    opacity: 0; transition: opacity 0.25s;
  }
  .frame canvas.ready { opacity: 1; }
  .style-name { display: grid; justify-items: center; gap: 0; }
  /* One line each, whatever the style's name, so nothing below moves when swiping. */
  .style-name p { white-space: nowrap; margin: 0; }
  .style-name .brand { font-size: 22px; line-height: 1.1; color: var(--sticker); }
  .size { font-size: 12px; font-weight: 600; line-height: 1.3; color: rgb(247 247 242 / 0.75); }
  .dots { display: flex; }
  .dots button { width: 28px; height: 28px; border: 0; background: none; display: grid; place-items: center; padding: 0; }
  .dots i { width: 7px; height: 7px; border-radius: 4px; background: rgb(255 255 255 / 0.45); transition: width 0.2s; }
  .dots button.on i { background: var(--sticker); width: 20px; }

  .controls { display: grid; gap: 14px; align-content: start; }
  fieldset { border: 0; padding: 0; margin: 0; min-inline-size: 0; }
  legend { font-size: 11px; margin-bottom: 6px; color: rgb(247 247 242 / 0.8); }
  legend span { color: var(--sticker); margin-inline-start: 6px; }
  .row { display: flex; gap: 6px; flex-wrap: wrap; }
  .sw { width: 36px; height: 36px; border-radius: 50%; background: var(--c); cursor: pointer; box-shadow: inset 0 0 0 2px rgb(255 255 255 / 0.35); position: relative; }
  .sw.on { box-shadow: 0 0 0 2px var(--case), 0 0 0 5px var(--sticker); }
  .sw:has(input:focus-visible) { outline: 3px solid var(--sticker); outline-offset: 5px; }
  .chip {
    display: inline-flex; align-items: center; gap: 5px; min-height: 34px; padding: 0 12px;
    border-radius: 17px; border: 1.5px solid rgb(247 247 242 / 0.35); background: none; color: var(--paper);
    font-size: 13px; font-weight: 700; cursor: pointer; white-space: nowrap;
  }
  .chip.on { background: var(--paper); color: var(--case); border-color: var(--paper); }
  .private { display: flex; align-items: center; justify-content: space-between; gap: 12px; cursor: pointer; font-size: 14px; font-weight: 700; color: var(--paper); }
  .private small { display: block; font-size: 12px; font-weight: 500; color: rgb(247 247 242 / 0.7); }
  .private input {
    appearance: none; flex: none; width: 44px; height: 26px; border-radius: 13px; margin: 0; cursor: pointer;
    background: var(--case-2); box-shadow: inset 0 0 0 1.5px rgb(247 247 242 / 0.35); position: relative;
  }
  .private input::after { content: ""; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: var(--paper); transition: translate 0.15s; }
  .private input:checked { background: var(--sticker); box-shadow: none; }
  .private input:checked::after { translate: 18px 0; background: var(--case); }
  .private input:focus-visible { outline: 3px solid var(--sticker); outline-offset: 2px; }
  .chip:has(input:focus-visible) { outline: 3px solid var(--sticker); outline-offset: 2px; }
  .actions { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); gap: 10px; margin-top: 2px; }
  .actions button {
    min-height: 54px; border-radius: 12px;
    font-family: var(--f-brand); font-style: italic; font-weight: 900; font-stretch: 115%; font-size: 20px;
  }
  .actions button:disabled { opacity: 0.5; cursor: progress; }
  .primary { background: var(--sticker); color: var(--case); border: 0; }
  .secondary { background: none; color: var(--paper); border: 2px solid var(--paper); }
  .status { text-align: center; font-size: 14px; font-weight: 600; min-height: 1.3em; color: var(--sticker); margin: -8px 0 -6px; }
  .more { display: grid; gap: 10px; background: var(--case-2); border-radius: 14px; padding: 12px; }
  .years { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .years .osd { font-size: 11px; margin-inline-end: auto; color: rgb(247 247 242 / 0.8); }
  .year { min-height: 36px; padding: 0 12px; border-radius: 8px; border: 0; background: var(--case); color: var(--paper); font-family: var(--f-brand); font-style: italic; font-weight: 900; font-size: 16px; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .ghost {
    display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 10px;
    border-radius: 10px; border: 0; background: var(--case); color: var(--paper); font-size: 14px; font-weight: 700;
  }
  .ghost.eject { color: var(--sticker); }
  .src { display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: rgb(247 247 242 / 0.75); margin: -4px 2px 0; }
  .year:hover, .arrow:hover, .back:hover, .ghost:hover { background: #2a2a33; }

  @container (min-width: 820px) {
    .share { padding: 28px 40px; }
    .layout { flex-direction: row; align-items: center; gap: 48px; }
    .stage-col { flex: 1 1 0; min-width: 0; }
    .controls { flex: 0 0 340px; }
    .frame { height: min(70cqh, 640px); }
  }
  @container (max-height: 640px) and (max-width: 819px) {
    .frame { height: 48cqh; }
  }
</style>
