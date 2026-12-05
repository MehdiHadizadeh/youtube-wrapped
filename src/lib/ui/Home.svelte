<script lang="ts">
  import Cassette from "./Cassette.svelte";
  import GetTape from "./GetTape.svelte";
  let { onFiles, onDemo, error = null }: { onFiles: (files: File[]) => void; onDemo: () => void; error?: string | null } = $props();
  let input: HTMLInputElement;
  let dragging = $state(false);
  let help = $state(false);
  const year = new Date().getFullYear();

  function pick(list: FileList | null) {
    const files = [...(list ?? [])];
    if (files.length) onFiles(files);
  }
</script>

<section
  class="home f-signal scan"
  class:dragging
  aria-labelledby="home-title"
  ondragover={(e) => { e.preventDefault(); dragging = true; }}
  ondragleave={() => (dragging = false)}
  ondrop={(e) => { e.preventDefault(); dragging = false; pick(e.dataTransfer?.files ?? null); }}
>
  <header class="osd bar"><span>Stop</span><span>SP</span></header>

  <div class="hero-tape" aria-hidden="true">
    <div class="tilt"><Cassette label="My year on YouTube" spinning={dragging} /></div>
  </div>

  <div class="title">
    <p class="osd dim">No tape</p>
    <h1 id="home-title" class="brand">YouTube<br />Wrapped</h1>
  </div>

  <div class="props">
    <p class="lab hand">Your year on YouTube,<br />rewound.</p>
    <div class="stk sticker"><b>{year}</b><span>unofficial</span></div>
  </div>

  <div class="slot">
    <button class="insert" onclick={() => input.click()}>
      <span class="mouth" aria-hidden="true"></span>
      <span class="osd cta">Insert your Takeout</span>
      <span class="types">The .zip Google emails you with your YouTube history (all parts), or the watch-history .html or .json inside it</span>
    </button>
    <!-- The demo is the path for people without an export, so it sits with that question,
         after the slot, not as a second way to load a file. -->
    <div class="noexport">
      <p class="hint"><b>No export yet?</b> Takeout is Google's download-your-data page. <button class="link" onclick={() => (help = true)}>Get yours in four steps</button>, or watch a sample tape first.</p>
      <button class="demo" onclick={onDemo}>
        <svg width="16" height="16" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1l7 4-7 4z" fill="currentColor" /></svg>
        Play the demo tape
      </button>
    </div>
    {#if error}<p class="err" role="alert">{error}</p>{/if}
    <input
      bind:this={input}
      class="vh"
      type="file"
      multiple
      accept=".zip,.tgz,.gz,.html,.htm,.json,.csv"
      onchange={(e) => pick(e.currentTarget.files)}
    />
  </div>

  <footer class="osd bar foot"><span class="safe">0 bytes sent</span><span>on this device</span></footer>

  {#if help}<GetTape onClose={() => (help = false)} />{/if}
</section>

<style>
  .home {
    position: absolute; inset: 0;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto auto auto auto;
    padding: 20px 20px 22px;
    gap: 16px;
  }
  .bar { display: flex; justify-content: space-between; position: relative; z-index: 2; font-size: 13px; }
  .hero-tape { position: relative; z-index: 2; display: grid; place-items: center; min-height: 0; }
  .hero-tape .tilt { width: min(78%, 300px); transform: rotate(-6deg); }
  @media (prefers-reduced-motion: no-preference) {
    .hero-tape .tilt { animation: float 6s ease-in-out infinite; }
  }
  @keyframes float { 50% { transform: rotate(-4deg) translateY(-6px); } }
  @media (max-height: 640px) { .hero-tape { display: none; } }
  .title { position: relative; z-index: 2; }
  .dim { opacity: 0.8; margin-bottom: 10px; }
  h1 { font-size: clamp(42px, 13cqw, 60px); }
  .props { display: flex; align-items: center; justify-content: space-between; gap: 12px; position: relative; z-index: 2; }
  .props .lab { font-size: 24px; transform: rotate(-2deg); }
  .sticker { width: 108px; height: 108px; background: var(--label); color: var(--case); transform: rotate(-9deg); }
  .sticker b { font-size: 30px; }
  .sticker span { font-size: 12px; margin-top: 4px; }
  .slot { position: relative; z-index: 2; display: grid; gap: 10px; }
  .insert {
    display: grid; gap: 10px; text-align: left;
    width: 100%;
    background: var(--case); border: 0; border-radius: 10px;
    padding: 14px 14px 16px;
    transition: transform 0.2s var(--ease-out);
  }
  .insert:hover, .dragging .insert { transform: translateY(-2px); }
  .mouth { height: 26px; border-radius: 4px; background: #000; box-shadow: inset 0 5px 8px rgb(255 255 255 / 0.07); display: block; }
  .dragging .mouth { box-shadow: inset 0 0 0 2px var(--sticker); }
  .cta { font-size: 20px; color: var(--sticker); }
  .types { font-size: 14px; font-weight: 600; color: rgb(247 247 242 / 0.85); }
  .noexport { display: grid; gap: 10px; border-top: 1.5px dashed rgb(247 247 242 / 0.45); padding-top: 12px; margin-top: 2px; }
  .hint { font-size: 14px; line-height: 1.4; }
  .demo {
    display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 14px;
    background: none; color: var(--paper); border: 2px solid var(--paper); border-radius: 10px; white-space: nowrap;
    font-family: var(--f-brand); font-style: italic; font-weight: 900; font-stretch: 110%; font-size: 16px;
  }
  .demo:hover { background: rgb(247 247 242 / 0.1); }
  .link { background: none; border: 0; padding: 0; text-decoration: underline; text-underline-offset: 3px; font-weight: 700; }
  .err { background: var(--paper); color: var(--case); padding: 10px 12px; font-weight: 600; font-size: 15px; }
  .foot { font-size: 13px; }
  @container (min-width: 820px) {
    .home {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr) auto auto auto minmax(0, 1fr) auto;
      column-gap: 64px; padding: 32px 56px 28px;
    }
    .bar { grid-column: 1 / -1; }
    .hero-tape { grid-column: 2; grid-row: 2 / 7; }
    .hero-tape .tilt { width: min(92%, 480px); }
    .title { grid-column: 1; grid-row: 3; }
    h1 { font-size: clamp(60px, 7.4cqw, 92px); }
    .props { grid-column: 1; grid-row: 4; }
    .slot { grid-column: 1; grid-row: 5; max-width: 520px; }
    .foot { grid-row: 7; }
  }
  .safe { color: var(--sticker); }

</style>
