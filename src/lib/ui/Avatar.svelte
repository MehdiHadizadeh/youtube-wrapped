<script lang="ts">
  import { toneOf, initialsOf } from "../art";

  // A creator's channel picture, fetched through our relay (relay/) when pictures are on.
  // Only the public channel ID is sent. Without a picture (demo tape, pictures off, or no
  // picture found) it shows the creator's initials on a label in their own colour.
  let { url, name, size = 96, on }: { url?: string; name: string; size?: number; on: boolean } = $props();

  const RELAY = import.meta.env.VITE_CHANNEL_RELAY as string | undefined;
  let id = $derived(url?.match(/\/channel\/(UC[A-Za-z0-9_-]{22})/)?.[1] ?? null);
  let failed = $state(false);
  let tone = $derived(toneOf(name));
  let initials = $derived(initialsOf(name));
</script>

<span class="av" style:--s="{size}px" style:--bg={tone.bg} style:--ink={tone.ink}>
  {#if on && RELAY && id && !failed}
    <img src="{RELAY}/v1/avatar/{id}" alt="" crossorigin="anonymous" loading="lazy" decoding="async" width={size} height={size} onerror={() => (failed = true)} />
  {:else}
    <span class="init" aria-hidden="true" dir="auto">{initials}</span>
  {/if}
</span>

<style>
  .av {
    width: var(--s); height: var(--s); flex: none;
    border-radius: 50%; overflow: hidden; display: grid; place-items: center;
    background: var(--bg); box-shadow: 0 0 0 3px var(--paper), 0 8px 18px rgb(0 0 0 / 0.3);
  }
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .init {
    font-family: var(--f-sticker); color: var(--ink);
    font-size: calc(var(--s) * 0.38); line-height: 1; letter-spacing: -0.02em;
  }
</style>
