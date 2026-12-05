<script lang="ts">
  import Cassette from "./Cassette.svelte";
  import type { Found } from "../ingest/types";
  import { num } from "../format";

  let { count, label, parse, found, source = "" }: {
    count: number; label: string; parse: { done: number; total: number } | null; found: Found[]; source?: string;
  } = $props();
  const kinds: Record<Found["kind"], string> = { watch: "watch history", search: "search history", subscriptions: "subscriptions" };
  let share = $derived(parse && parse.total ? parse.done / parse.total : 0);
  // Where the worker is: 0 opening, 1 found the files, 2 reading plays, 3 working out the story.
  let stage = $derived(label === "rewinding" ? 3 : parse ? 2 : found.length ? 1 : 0);
  const STEPS = ["Open the archive", "Find your history", "Read every play", "Rewind the year"];
</script>

<section class="loading f-signal scan" aria-busy="true" aria-labelledby="load-title">
  <header class="osd bar"><span>Play</span><span>SP</span></header>

  <div class="count">
    <p class="osd dim" id="load-title">Reading your tape</p>
    <p class="brand n" aria-live="off">{num(count)}</p>
    <p class="osd">moments found</p>
  </div>

  <div class="tape"><Cassette spinning /></div>

  <div class="meter">
    {#if source}<p class="src" dir="auto">{source}</p>{/if}
    <ol class="steps" aria-live="polite">
      {#each STEPS as s, i}
        <li class:done={i < stage} class:now={i === stage}>
          <span class="tick" aria-hidden="true">
            {#if i < stage}<svg width="12" height="12" viewBox="0 0 12 12"><path d="M1.5 6.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square" /></svg>{/if}
          </span>
          <span>{s}{#if i === 1 && found.length} · {found.map((f) => kinds[f.kind]).join(", ")}{/if}{#if i === 2 && parse} · {Math.round(share * 100)}%{/if}</span>
        </li>
      {/each}
    </ol>
    <div class="track" role="progressbar" aria-label="Reading" aria-valuemin="0" aria-valuemax="100" aria-valuenow={Math.round(((stage + (stage === 2 ? share : 0)) / 4) * 100)}>
      <i style:width="{((stage + (stage === 2 ? share : 0)) / 4) * 100}%"></i>
    </div>
  </div>

  <footer class="osd bar foot"><span class="safe">0 bytes sent</span><span>on this device</span></footer>
</section>

<style>
  .loading {
    position: absolute; inset: 0;
    display: grid; grid-template-rows: auto auto minmax(0, 1fr) auto auto;
    padding: 20px 20px 22px; gap: 16px; overflow-y: auto;
  }
  .loading > * { position: relative; z-index: 2; }
  .bar { display: flex; justify-content: space-between; font-size: 13px; }
  .count { margin-top: 4cqh; }
  .dim { opacity: 0.85; margin-bottom: 6px; }
  .n { font-size: clamp(52px, 18cqw, 84px); font-variant-numeric: tabular-nums; }
  .tape { align-self: center; justify-self: center; width: min(80%, 320px, 130cqh); container-type: inline-size; }
  .meter { display: grid; gap: 10px; }
  .src { font-size: 14px; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; opacity: 0.9; }
  .steps { list-style: none; padding: 0; margin: 0; display: grid; gap: 6px; }
  .steps li { display: flex; align-items: center; gap: 10px; font-size: 15px; font-weight: 600; opacity: 0.55; }
  .steps li.done { opacity: 0.9; }
  .steps li.now { opacity: 1; font-weight: 800; }
  .tick { width: 20px; height: 20px; border-radius: 50%; display: grid; place-items: center; box-shadow: inset 0 0 0 2px currentColor; flex: none; }
  .done .tick { background: var(--sticker); color: var(--case); box-shadow: none; }
  .now .tick { box-shadow: inset 0 0 0 2px var(--sticker); }
  @media (prefers-reduced-motion: no-preference) { .now .tick { animation: blink 1s steps(2) infinite; } }
  @keyframes blink { 50% { box-shadow: inset 0 0 0 2px transparent; } }
  .track { height: 6px; background: rgb(255 255 255 / 0.25); }
  .track i { display: block; height: 100%; background: var(--sticker); transition: width 0.3s linear; }
  .safe { color: var(--sticker); }
  @container (min-width: 820px) {
    .loading { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto auto; column-gap: 64px; padding: 32px 56px 28px; }
    .bar { grid-column: 1 / -1; }
    .count { grid-column: 1; grid-row: 2; align-self: end; margin: 0; }
    .tape { grid-column: 2; grid-row: 2 / 4; width: min(90%, 440px); }
    .meter { grid-column: 1; grid-row: 3; max-width: 440px; }
    .n { font-size: clamp(72px, 9cqw, 120px); }
  }
</style>
