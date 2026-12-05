<script lang="ts">
  import Slide from "./Slide.svelte";
  import type { Slide as S, StoryData } from "./slides";

  let { slides, data, timeZone, onShare, onExit, onEject, start = 0, hold = false }: {
    slides: S[]; data: StoryData; timeZone: string; onShare: (at: number) => void; onExit: () => void; onEject: () => void;
    start?: number; hold?: boolean;
  } = $props();

  const DURATION = 8000;
  let i = $state(Math.min(start, slides.length - 1));
  let paused = $state(hold);
  let elapsed = $state(0);
  let last = 0;
  let raf = 0;
  let current = $derived(slides[i]);
  const auto = true;

  function go(n: number) {
    // Past the last slide the story ends on the card page.
    if (n >= slides.length) return onShare(i);
    const next = Math.max(0, Math.min(slides.length - 1, n));
    if (next === i) return;
    i = next;
    elapsed = 0;
  }

  function frame(now: number) {
    if (last && !paused && auto) {
      elapsed += now - last;
      if (elapsed >= DURATION) go(i + 1);
    }
    last = now;
    raf = requestAnimationFrame(frame);
  }
  $effect(() => {
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  });

  // Tap left third = back, rest = forward; hold = pause; horizontal swipe.
  let down: { x: number; y: number; t: number } | null = null;
  let holdTimer = 0;
  const interactive = (t: EventTarget | null) => t instanceof Element && t.closest("button, a, input, select, label");

  function onDown(e: PointerEvent) {
    if (interactive(e.target)) return;
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    holdTimer = window.setTimeout(() => (paused = true), 220);
  }
  function onUp(e: PointerEvent, el: HTMLElement) {
    clearTimeout(holdTimer);
    if (!down) return;
    const dx = e.clientX - down.x;
    const held = performance.now() - down.t > 220;
    const box = el.getBoundingClientRect();
    if (Math.abs(dx) > 50) go(dx < 0 ? i + 1 : i - 1);
    else if (!held) go(e.clientX - box.left < box.width / 3 ? i - 1 : i + 1);
    paused = false;
    down = null;
  }
  function onKey(e: KeyboardEvent) {
    if (e.key === "ArrowRight") go(i + 1);
    else if (e.key === "ArrowLeft") go(i - 1);
    else if (e.key === " " && !interactive(e.target)) { e.preventDefault(); paused = !paused; }
    else if (e.key === "Escape") onExit();
  }
</script>

<svelte:window onkeydown={onKey} />

<section
  class="story"
  aria-roledescription="carousel"
  aria-label="Your {data.label} on YouTube"
  onpointerdown={onDown}
  onpointerup={(e) => onUp(e, e.currentTarget)}
  onpointercancel={() => { clearTimeout(holdTimer); paused = false; down = null; }}
>
  {#key i}
    <div class="frame" role="group" aria-roledescription="slide" aria-label="{i + 1} of {slides.length}">
      <Slide slide={current} {data} {timeZone} onShare={() => onShare(i)} onReplay={() => go(0)} onYears={onExit} />
      <div class="sweep" aria-hidden="true"></div>
    </div>
  {/key}

  <header class="chrome" class:dark={current.field === "label" || current.field === "sticker"}>
    <div class="segs" aria-hidden="true">
      {#each slides as _, n}
        <i><b style:width="{n < i ? 100 : n === i ? (auto ? Math.min(100, (elapsed / DURATION) * 100) : 100) : 0}%"></b></i>
      {/each}
    </div>
    <div class="osd top">
      <span>{paused ? "Pause" : "Play"} · Act {current.act}{data.demo ? " · Demo" : ""}</span>
      <button class="eject osd" onclick={onEject}>Eject</button>
    </div>
  </header>

  <div class="nav">
    <button class="vh" onclick={() => go(i - 1)} disabled={i === 0}>Previous slide</button>
    <button class="vh" onclick={() => go(i + 1)}>{i === slides.length - 1 ? "Make your card" : "Next slide"}</button>
    <button class="vh" onclick={() => (paused = !paused)}>{paused ? "Resume" : "Pause"}</button>
  </div>
  <p class="vh" aria-live="polite">Slide {i + 1} of {slides.length}</p>
</section>

<!-- Wide screens get visible controls beside the 9:16 frame; phones tap and swipe. -->
<div class="deck" aria-hidden="true">
  <button class="ctl prev" tabindex="-1" onclick={() => go(i - 1)} disabled={i === 0}>
    <svg width="22" height="22" viewBox="0 0 18 18"><path d="M11 3L5 9l6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
  </button>
  <div class="side">
    <button class="ctl" tabindex="-1" onclick={() => go(i + 1)}>
      <svg width="22" height="22" viewBox="0 0 18 18"><path d="M7 3l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>
    </button>
    <button class="ctl" tabindex="-1" onclick={() => (paused = !paused)}>
      {#if paused}<svg width="18" height="18" viewBox="0 0 10 10"><path d="M2.5 1.5l6 3.5-6 3.5z" fill="currentColor" /></svg>
      {:else}<svg width="18" height="18" viewBox="0 0 10 10"><path d="M2 1.5h2v7H2zM6 1.5h2v7H6z" fill="currentColor" /></svg>{/if}
    </button>
    <p class="keys osd"><kbd>←</kbd> <kbd>→</kbd> skip<br /><kbd>Space</kbd> pause<br /><kbd>Esc</kbd> tapes</p>
  </div>
</div>

<style>
  .deck { display: none; }
  @media (min-width: 1000px) and (min-height: 560px) {
    /* These sit just outside the stage's edges (the stage is their containing block). */
    .deck { display: contents; }
    .ctl {
      width: 56px; height: 56px; border-radius: 50%; border: 0; display: grid; place-items: center;
      background: var(--case-2); color: var(--paper); transition: background 0.15s;
    }
    .ctl:hover:not(:disabled) { background: #2a2a33; }
    .ctl:disabled { opacity: 0.35; }
    .prev { position: absolute; top: 50%; translate: 0 -50%; right: calc(100% + 32px); }
    .side { position: absolute; top: 50%; translate: 0 -50%; left: calc(100% + 32px); display: grid; gap: 12px; justify-items: start; }
    .keys { white-space: nowrap; font-size: 11px; line-height: 2.1; color: rgb(247 247 242 / 0.7); margin-top: 8px; }
    kbd { font: inherit; border: 1px solid rgb(247 247 242 / 0.4); border-radius: 3px; padding: 1px 5px; }
  }
  .story { position: absolute; inset: 0; border-radius: inherit; overflow: hidden; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
  .frame { position: absolute; inset: 0; }
  .chrome { position: absolute; left: 0; right: 0; top: 0; padding: 14px 20px 0; z-index: 4; color: var(--paper); pointer-events: none; }
  .chrome.dark { color: var(--case); }
  .segs { display: flex; gap: 3px; }
  .segs i { flex: 1; height: 3px; background: currentColor; opacity: 1; position: relative; }
  .segs i::before { content: ""; position: absolute; inset: 0; background: inherit; }
  .segs i { background: color-mix(in srgb, currentColor 30%, transparent); }
  .segs b { display: block; height: 100%; background: currentColor; }
  .top { display: flex; justify-content: space-between; align-items: center; margin-top: 12px; font-size: 12px; }
  .eject { pointer-events: auto; background: none; border: 1.5px solid currentColor; border-radius: 4px; padding: 6px 10px; font-size: 12px; }

  /* The rewind sweep: a tracking band races down the screen on every slide change. */
  .sweep { position: absolute; inset: 0; z-index: 3; pointer-events: none; opacity: 0; }
  @media (prefers-reduced-motion: no-preference) {
    .frame { animation: settle 0.32s var(--ease-out) both; }
    .sweep {
      opacity: 1;
      background: linear-gradient(180deg, transparent 0 40%, rgb(255 255 255 / 0.55) 46%, rgb(255 255 255 / 0.15) 50%, transparent 56%);
      background-size: 100% 260%;
      animation: sweep 0.3s linear both;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .frame { animation: fade 0.2s ease-out both; }
  }
  @keyframes sweep { from { background-position: 0 100%; } to { background-position: 0 0%; opacity: 0; } }
  @keyframes settle { from { transform: translateY(-1.5%); filter: blur(2px); } }
  @keyframes fade { from { opacity: 0; } }
</style>
