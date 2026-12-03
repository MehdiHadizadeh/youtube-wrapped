<script lang="ts">
  // A creator's channel picture, fetched through our relay (relay/) when the viewer
  // turned pictures on. Only the public channel ID is sent. Without a picture it
  // falls back to the creator's initial on a sticker.
  let { url, name, size = 96, on }: { url?: string; name: string; size?: number; on: boolean } = $props();

  const RELAY = import.meta.env.VITE_CHANNEL_RELAY as string | undefined;
  let id = $derived(url?.match(/\/channel\/(UC[A-Za-z0-9_-]{22})/)?.[1] ?? null);
  let failed = $state(false);
  let initial = $derived([...name.trim()][0]?.toUpperCase() ?? "?");
</script>

<span class="av" style:--s="{size}px">
  {#if on && RELAY && id && !failed}
    <img src="{RELAY}/v1/avatar/{id}" alt="" crossorigin="anonymous" loading="lazy" decoding="async" onerror={() => (failed = true)} />
  {:else}
    <span class="init" aria-hidden="true">{initial}</span>
  {/if}
</span>

<style>
  .av {
    width: var(--s); height: var(--s); flex: none;
    border-radius: 50%; overflow: hidden; display: grid; place-items: center;
    background: var(--case); box-shadow: 0 0 0 3px var(--paper), 0 8px 18px rgb(0 0 0 / 0.3);
  }
  img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .init { font-family: var(--f-sticker); color: var(--sticker); font-size: calc(var(--s) * 0.45); line-height: 1; }
</style>
