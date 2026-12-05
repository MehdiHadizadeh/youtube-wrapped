<script lang="ts">
  import Cassette from "./Cassette.svelte";
  import type { Done } from "../ingest/types";
  import type { Scope } from "../story/slides";
  import { num, makeFmt } from "../format";

  let {
    data, demo = false, scope = $bindable(), withSearch = $bindable(), thumbs = $bindable(), timeZone, onPlay, onEject,
  }: {
    data: Done; demo?: boolean; scope: Scope; withSearch: boolean; thumbs: boolean; timeZone: string;
    onPlay: () => void; onEject: () => void;
  } = $props();

  let fmt = $derived(makeFmt(timeZone));
  let report = $derived(scope === "all" ? data.analysis.all : data.analysis.perYear[scope]);
  let partial = $derived(scope !== "all" && (report.start > Date.UTC(scope, 0, 15) || report.end < Date.UTC(scope, 11, 17)));
  let searchCount = $derived(
    scope === "all" ? Object.values(data.searches).reduce((a, s) => a + s.count, 0) : data.searches[scope]?.count ?? 0,
  );
  let label = $derived(scope === "all" ? "All time" : String(scope));
</script>

<section class="ready f-signal scan" aria-labelledby="ready-title">
  <header class="osd bar"><span>Pause</span><button class="eject osd" onclick={onEject}>Eject</button></header>

  <div class="head">
    <div>
      <p class="osd dim">{demo ? "Demo tape ready" : "Tape ready"}</p>
      <h1 id="ready-title" class="brand">{num(data.analysis.all.totals.videos)}<br />plays</h1>
      <p class="range">{fmt.date(data.analysis.all.start)} to {fmt.date(data.analysis.all.end)}</p>
    </div>
    <div class="tape"><Cassette label={scope === "all" ? "Whole tape" : `My ${scope}`} /></div>
  </div>

  <div class="controls">
    <fieldset>
      <legend class="osd">Pick a tape</legend>
      <div class="years">
        <label class="chip all" class:on={scope === "all"}>
          <input type="radio" name="scope" value="all" bind:group={scope} class="vh" />
          <span class="brand">All time</span>
          <small>{num(data.analysis.all.totals.videos)} plays</small>
        </label>
        {#each data.analysis.years as y}
          <label class="chip" class:on={y === scope}>
            <input type="radio" name="scope" value={y} bind:group={scope} class="vh" />
            <span class="brand">{y}</span>
            <small>{num(data.analysis.perYear[y].totals.videos)}</small>
          </label>
        {/each}
      </div>
    </fieldset>

    {#if partial}
      <p class="note lab hand">Your file covers {fmt.day(report.start)} to {fmt.day(report.end)} of {scope}. The story counts only those days.</p>
    {/if}

    {#if demo}<p class="demo-note">A made-up viewer watching real, public videos, so you can see how it works. Drop your own export to get yours.</p>{/if}
    <div class="opts">
      <label class="toggle">
        <input type="checkbox" bind:checked={thumbs} />
        <span>Show pictures<small>Video thumbnails load from YouTube's image server; creator pictures come through our small image relay, which only receives channel IDs. Your history never leaves this device.</small></span>
      </label>
      {#if searchCount}
        <label class="toggle">
          <input type="checkbox" bind:checked={withSearch} />
          <span>Include my {num(searchCount)} searches<small>Shown in the story, never on your share card.</small></span>
        </label>
      {/if}
    </div>

    <button class="play" onclick={onPlay}>
      <svg width="22" height="22" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1l7 4-7 4z" fill="currentColor" /></svg>
      <span>Play {label}</span>
    </button>
    {#if data.invalid}<p class="fine">{num(data.invalid)} entries had unreadable dates and were left out.</p>{/if}
  </div>
</section>

<style>
  .ready {
    position: absolute; inset: 0;
    display: flex; flex-direction: column;
    padding: 20px 20px 22px; gap: 16px;
    overflow-x: hidden; overflow-y: auto;
  }
  .ready > * { position: relative; z-index: 2; }
  .bar { display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
  .eject { background: none; border: 1.5px solid currentColor; border-radius: 4px; padding: 6px 10px; font-size: 12px; }
  .dim { opacity: 0.85; margin-bottom: 6px; font-size: 14px; }
  h1 { font-size: clamp(36px, 11cqw, 52px); margin-bottom: 6px; }
  .range { font-size: 15px; font-weight: 600; }
  .head { display: grid; grid-template-columns: minmax(0, 1fr) 132px; gap: 14px; align-items: center; }
  .tape { transform: rotate(6deg); }
  .controls { display: grid; gap: 14px; margin-top: auto; }
  /* fieldset defaults to min-inline-size: min-content, which pushed the chips past the screen. */
  fieldset { border: 0; padding: 0; margin: 0; min-inline-size: 0; display: grid; gap: 8px; }
  legend { font-size: 14px; margin-bottom: 8px; }
  .years { display: grid; grid-template-columns: repeat(auto-fill, minmax(72px, 1fr)); gap: 6px; }
  .chip {
    display: grid; gap: 1px; padding: 7px 9px 8px;
    background: var(--signal-deep); border-radius: 8px; cursor: pointer;
    transition: background 0.15s, color 0.15s;
  }
  .chip.all { grid-column: span 2; }
  .chip .brand { font-size: 20px; }
  .chip small { font-size: 13px; font-weight: 600; opacity: 0.9; }
  .chip.on { background: var(--sticker); color: var(--case); }
  .chip:has(input:focus-visible) { outline: 3px solid var(--sticker); outline-offset: 2px; }
  .note { font-size: 20px; transform: rotate(-1deg); }
  .opts { display: grid; gap: 12px; }
  .toggle { display: flex; gap: 12px; align-items: flex-start; font-weight: 700; font-size: 16px; line-height: 1.35; cursor: pointer; }
  .toggle input { width: 22px; height: 22px; accent-color: var(--sticker); margin-top: 1px; flex: none; }
  .toggle small { display: block; font-weight: 500; font-size: 14px; opacity: 0.9; margin-top: 2px; }
  .play {
    position: sticky; bottom: 0; box-shadow: 0 -14px 20px var(--signal);
    display: flex; align-items: center; justify-content: center; gap: 12px;
    background: var(--case); color: var(--sticker); border: 0; border-radius: 10px;
    min-height: 60px;
    font-family: var(--f-brand); font-style: italic; font-weight: 900; font-stretch: 120%; font-size: 24px; letter-spacing: -0.02em;
  }
  .fine { font-size: 13px; opacity: 0.85; }
  .demo-note { background: var(--sticker); color: var(--case); padding: 10px 12px; font-size: 15px; font-weight: 700; line-height: 1.35; border-radius: 4px; }
  @container (min-width: 820px) {
    .ready {
      display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr);
      column-gap: 64px; padding: 32px 56px 28px;
    }
    .bar { grid-column: 1 / -1; }
    .head { grid-template-columns: minmax(0, 1fr); align-self: center; justify-items: start; gap: 28px; }
    .head h1 { font-size: clamp(56px, 7cqw, 88px); }
    .tape { width: min(70%, 340px); }
    .controls { align-self: center; margin-top: 0; }
    .play { position: static; box-shadow: none; }
  }
</style>
