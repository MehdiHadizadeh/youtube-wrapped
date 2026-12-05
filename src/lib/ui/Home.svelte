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
      <span class="types">.zip (all parts) · watch-history .html or .json</span>
    </button>
    <p class="hint">Don't have it yet? <button class="link" onclick={() => (help = true)}>Get your tape</button> or <button class="link" onclick={onDemo}>play a demo tape</button>.</p>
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
  .hint { font-size: 15px; line-height: 1.4; }
  .link { background: none; border: 0; padding: 0; text-decoration: underline; text-underline-offset: 3px; font-weight: 700; }
  .err { background: var(--paper); color: var(--case); padding: 10px 12px; font-weight: 600; font-size: 15px; }
  .foot { font-size: 13px; }
  .safe { color: var(--sticker); }

</style>
