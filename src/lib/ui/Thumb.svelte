<script lang="ts">
  import { thumbUrl } from "../story/slides";
  import { toneOf, headlineOf } from "../art";

  // A 16:9 picture in a TV-ish black frame. Without a real thumbnail (demo tape, pictures
  // off, removed video) it shows a title card in the creator's colour instead, so every
  // slide still has its picture and the layout never depends on the network.
  let { id, alt, on, tilt = 0, title = "", channel = "" }: {
    id: string | null | undefined; alt: string; on: boolean; tilt?: number; title?: string; channel?: string;
  } = $props();
  let failed = $state(false);
  let tone = $derived(toneOf(channel || title));
</script>

<figure class="tv" style:rotate="{tilt}deg">
  {#if on && id && !failed}
    <img src={thumbUrl(id)} {alt} crossorigin="anonymous" loading="lazy" decoding="async" referrerpolicy="no-referrer" width="320" height="180" onerror={() => (failed = true)} />
  {:else}
    <div class="card" style:--bg={tone.bg} style:--ink={tone.ink} aria-hidden="true">
      {#if title}<p class="head" dir="auto">{headlineOf(title)}</p>{/if}
      {#if channel}<p class="ch" dir="auto">{channel}</p>{/if}
      <svg class="play" viewBox="0 0 10 10" width="22" height="22"><path d="M2.5 1.5l6 3.5-6 3.5z" fill="currentColor" /></svg>
    </div>
  {/if}
</figure>

<style>
  .tv {
    position: relative;
    aspect-ratio: 16 / 9;
    container-type: inline-size;
    background: var(--case);
    border: 6px solid var(--case);
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 10px 24px rgb(0 0 0 / 0.3);
    flex: none;
  }
  img { width: 100%; height: 100%; object-fit: cover; display: block; border-radius: 3px; }
  .card {
    position: relative; width: 100%; height: 100%;
    display: flex; flex-direction: column; justify-content: flex-end; gap: 4px;
    padding: 10px 12px; border-radius: 3px;
    background: repeating-linear-gradient(0deg, rgb(255 255 255 / 0.05) 0 1px, transparent 1px 3px), var(--bg);
    color: var(--ink); text-align: start;
  }
  .head {
    font-family: var(--f-brand); font-weight: 900; font-style: italic; font-stretch: 115%;
    font-size: clamp(14px, 9cqw, 30px); line-height: 0.95; letter-spacing: -0.02em;
    display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
  }
  .ch { font-size: 12px; font-weight: 700; opacity: 0.85; }
  .play { position: absolute; top: 10px; inset-inline-end: 10px; opacity: 0.85; }
</style>
