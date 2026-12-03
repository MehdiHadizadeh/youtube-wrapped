<script lang="ts">
  import { thumbUrl } from "../story/slides";

  // A 16:9 picture in a TV-ish black frame. With thumbnails off (or a removed video) it
  // shows a blank tape screen instead, so the layout never depends on the network.
  let { id, alt, on, tilt = 0 }: { id: string | null | undefined; alt: string; on: boolean; tilt?: number } = $props();
  let failed = $state(false);
</script>

<figure class="tv" style:rotate="{tilt}deg">
  {#if on && id && !failed}
    <img src={thumbUrl(id)} {alt} loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror={() => (failed = true)} />
  {:else}
    <div class="blank" aria-hidden="true">
      <svg viewBox="0 0 10 10" width="28" height="28"><path d="M2.5 1.5l6 3.5-6 3.5z" fill="currentColor" /></svg>
    </div>
  {/if}
</figure>

<style>
  .tv {
    position: relative;
    aspect-ratio: 16 / 9;
    background: var(--case);
    border: 6px solid var(--case);
    border-radius: 8px;
    overflow: hidden;
    box-shadow: 0 10px 24px rgb(0 0 0 / 0.3);
    flex: none;
  }
  img { width: 100%; height: 100%; object-fit: cover; display: block; border-radius: 3px; }
  .blank {
    width: 100%; height: 100%; display: grid; place-items: center; color: rgb(247 247 242 / 0.5);
    background: repeating-linear-gradient(0deg, rgb(255 255 255 / 0.05) 0 1px, transparent 1px 3px), var(--case-2);
  }
</style>
