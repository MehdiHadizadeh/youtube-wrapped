<script lang="ts">
  import Cassette from "./Cassette.svelte";
  import type { Found } from "../ingest/types";
  import { num } from "../format";

  let { count, label, parse, found }: { count: number; label: string; parse: { done: number; total: number } | null; found: Found[] } = $props();
  const kinds: Record<Found["kind"], string> = { watch: "watch history", search: "search history", subscriptions: "subscriptions" };
  let share = $derived(parse && parse.total ? parse.done / parse.total : 0);
</script>

<section class="loading f-signal scan" aria-live="polite" aria-busy="true">
  <header class="osd bar"><span>Play</span><span>SP</span></header>
  <div class="count">
    <p class="osd dim">Reading your tape</p>
    <p class="brand n">{num(count)}</p>
    <p class="osd">moments found</p>
  </div>
  <div class="tape"><Cassette spinning /></div>
  <div class="meter">
    <div class="track"><i style:width="{Math.round(share * 100)}%"></i></div>
    <p class="osd file">{parse ? `${Math.round(share * 100)}% · ` : ""}{label || "opening the archive"}</p>
    {#if found.length}
      <ul class="found">
        {#each found as f}<li class="osd"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 6.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" /></svg>{kinds[f.kind]}</li>{/each}
      </ul>
    {/if}
  </div>
  <footer class="osd bar foot"><span class="safe">0 bytes sent</span><span>on this device</span></footer>
</section>

<style>
  .loading {
    position: absolute; inset: 0;
    display: grid; grid-template-rows: auto auto 1fr auto auto;
    padding: 20px 20px 22px; gap: 18px;
  }
  .bar { display: flex; justify-content: space-between; position: relative; z-index: 2; }
  .count { margin-top: 8cqh; position: relative; z-index: 2; }
  .dim { opacity: 0.8; margin-bottom: 6px; }
  .n { font-size: clamp(52px, 18cqw, 84px); }
  .tape { align-self: center; position: relative; z-index: 2; }
  .meter { position: relative; z-index: 2; display: grid; gap: 8px; }
  .track { height: 6px; background: rgb(255 255 255 / 0.25); }
  .track i { display: block; height: 100%; background: var(--sticker); transition: width 0.3s linear; }
  .file { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .found { list-style: none; padding: 0; display: flex; flex-wrap: wrap; gap: 6px 14px; color: var(--sticker); }
  .found li { display: flex; align-items: center; gap: 6px; }
  .foot { font-size: 13px; }
  .safe { color: var(--sticker); }
</style>
