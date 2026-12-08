<script lang="ts">
  import Cassette from "./Cassette.svelte";
  import GetTape from "./GetTape.svelte";
  import RepoLink from "./RepoLink.svelte";
  let { onFiles, onDemo, error = null, rejected = "" }: { onFiles: (files: File[]) => void; onDemo: () => void; error?: string | null; rejected?: string } = $props();
  let input: HTMLInputElement;
  let dragging = $state(false);
  let help = $state(false);
  const year = new Date().getFullYear();

  function pick(list: FileList | null) {
    const files = [...(list ?? [])];
    if (files.length) onFiles(files);
  }

  // A dropped folder (an unzipped Takeout) arrives as one empty entry; walk it for its files.
  async function walk(entry: FileSystemEntry): Promise<File[]> {
    if (entry.isFile) return [await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej))];
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    const out: File[] = [];
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej));
      if (!batch.length) return out;
      for (const child of batch) for (const f of await walk(child)) out.push(f);
    }
  }

  async function drop(dt: DataTransfer | null) {
    const entries = [...(dt?.items ?? [])].map((i) => i.webkitGetAsEntry?.()).filter((e): e is FileSystemEntry => !!e);
    if (!entries.some((e) => e.isDirectory)) return pick(dt?.files ?? null);
    const files = (await Promise.all(entries.map(walk))).flat();
    if (files.length) onFiles(files);
  }
</script>

<section
  class="home f-signal scan"
  class:dragging
  aria-labelledby="home-title"
  ondragover={(e) => { e.preventDefault(); dragging = true; }}
  ondragleave={() => (dragging = false)}
  ondrop={(e) => { e.preventDefault(); dragging = false; drop(e.dataTransfer); }}
>
  <header class="osd bar"><span>Stop</span><span>Unofficial · {year}</span></header>

  <div class="hero-tape" aria-hidden="true">
    <div class="tilt"><Cassette label="My year on YouTube" spinning={dragging} /></div>
  </div>

  <div class="title">
    <p class="osd dim">No tape</p>
    <h1 id="home-title" class="brand">YouTube<br />Wrapped</h1>
    <p class="sub">Your year on YouTube, played back from your own export.</p>
  </div>


  <div class="slot">
    {#if error}
      <div class="err" role="alert">
        <p class="osd err-k">Tape rejected</p>
        {#if rejected}<p class="err-f" dir="auto">{rejected}</p>{/if}
        <p>{error}</p>
        <div class="err-do">
          <button onclick={() => input.click()}>Try another file</button>
          <button onclick={() => (help = true)}>How to export</button>
        </div>
      </div>
    {/if}
    <button class="insert" class:bad={!!error} onclick={() => input.click()}>
      <!-- The front of a VCR: a flap that swings open on hover or when a file is dragged
           over, a tape that slides in, and a small display. -->
      <span class="deck" aria-hidden="true">
        <span class="mouth"><span class="tape-in"></span><span class="flap"></span></span>
        <span class="lcd osd">{dragging ? "LOAD" : "--:--"}</span>
      </span>
      <span class="osd cta">Insert your Takeout</span>
      <span class="types">The .zip Google emails you with your YouTube history (all parts), or the watch-history .html or .json inside it</span>
    </button>
    <!-- Most visitors have no export yet: asking Google for one and trying the demo are
         two equal buttons, not a link inside a sentence. -->
    <div class="noexport">
      <p class="osd q">No export yet?</p>
      <div class="paths">
        <button class="how" onclick={() => (help = true)}>
          <b>Get your export</b><span>4 steps on Google</span>
        </button>
        <button class="demo" onclick={onDemo}>
          <b><svg width="12" height="12" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 1l7 4-7 4z" fill="currentColor" /></svg>Play the demo</b><span>A sample tape</span>
        </button>
      </div>
    </div>
    <input
      bind:this={input}
      class="vh"
      type="file"
      multiple
      accept=".zip,.tgz,.gz,.html,.htm,.json,.csv"
      onchange={(e) => pick(e.currentTarget.files)}
    />
  </div>

  <footer class="osd bar foot"><span class="safe">0 bytes sent</span><RepoLink /></footer>

  {#if help}<GetTape onClose={() => (help = false)} {onDemo} />{/if}
</section>

<style>
  .home {
    position: absolute; inset: 0;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto auto auto;
    padding: 20px 20px 22px;
    gap: 14px;
    overflow-y: auto;
  }
  .bar { display: flex; justify-content: space-between; position: relative; z-index: 2; font-size: 13px; }
  /* Sized by the room left over, so the tape never runs into the title on short screens. */
  .hero-tape { position: relative; z-index: 2; display: grid; place-items: center; min-height: 0; container-type: size; }
  .hero-tape .tilt { width: min(78cqw, 300px, 125cqh); transform: rotate(-6deg); }
  @container (max-height: 64px) { .hero-tape .tilt { display: none; } }
  @media (prefers-reduced-motion: no-preference) {
    .hero-tape .tilt { animation: float 6s ease-in-out infinite; }
  }
  @keyframes float { 50% { transform: rotate(-4deg) translateY(-6px); } }
  .title { position: relative; z-index: 2; }
  .dim { opacity: 0.8; margin-bottom: 10px; }
  h1 { font-size: clamp(42px, 13cqw, 60px); }
  .sub { font-size: 16px; font-weight: 600; margin-top: 10px; max-width: 32ch; }
  .title { margin-bottom: 14px; }
  .slot { position: relative; z-index: 2; display: grid; gap: 10px; }
  .insert {
    display: grid; gap: 10px; text-align: left;
    width: 100%;
    background: var(--case); border: 0; border-radius: 10px;
    padding: 14px 14px 16px;
    transition: transform 0.2s var(--ease-out);
  }
  .insert:hover, .dragging .insert { transform: translateY(-2px); }
  .deck { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: center; }
  .mouth {
    position: relative; display: block; height: 34px; border-radius: 4px; overflow: hidden;
    background: #000; box-shadow: inset 0 2px 6px rgb(0 0 0 / 0.9), 0 1px 0 rgb(255 255 255 / 0.08);
    perspective: 240px;
  }
  .flap {
    position: absolute; inset: 3px 4px; border-radius: 2px; transform-origin: top;
    background: linear-gradient(#2a2a33, #17171d); box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.12);
    transition: transform 0.35s var(--ease-out);
  }
  .tape-in {
    position: absolute; left: 14%; right: 14%; top: 4px; height: 26px; border-radius: 2px;
    background: linear-gradient(var(--paper) 0 55%, var(--label) 55% 64%, #0c0c10 64%);
    transform: translateY(-110%); transition: transform 0.45s var(--ease-out) 0.1s;
  }
  .insert:hover .flap, .insert:focus-visible .flap, .dragging .flap { transform: rotateX(78deg); }
  .dragging .tape-in { transform: translateY(0); }
  .lcd { background: #050507; color: var(--sticker); font-size: 13px; padding: 7px 8px; border-radius: 3px; box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.08); min-width: 58px; text-align: center; }
  .dragging .lcd { color: var(--label); }
  @media (prefers-reduced-motion: reduce) { .flap, .tape-in { transition: none; } }
  .cta { font-size: 20px; color: var(--sticker); }
  .types { font-size: 14px; font-weight: 600; color: rgb(247 247 242 / 0.85); }
  .insert.bad { box-shadow: 0 0 0 3px var(--label); }
  .noexport { display: grid; gap: 8px; }
  .q { font-size: 12px; opacity: 0.9; }
  .paths { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .paths button {
    display: grid; gap: 2px; justify-items: start; text-align: left; min-height: 56px; padding: 9px 10px; min-width: 0;
    border-radius: 10px; font-size: 13px; font-weight: 600;
  }
  .paths b { display: inline-flex; align-items: center; gap: 6px; font-family: var(--f-brand); font-style: italic; font-weight: 900; font-stretch: 105%; font-size: clamp(13px, 3.8cqw, 17px); white-space: nowrap; }
  .how { background: var(--paper); color: var(--case); border: 0; }
  .how span { color: #3d3d47; }
  .demo { background: none; color: var(--paper); border: 2px solid var(--paper); }
  .how:hover { background: #fff; }
  .demo:hover { background: rgb(247 247 242 / 0.1); }
  .err { background: var(--paper); color: var(--case); padding: 12px; font-weight: 600; font-size: 15px; line-height: 1.4; border-radius: 10px; display: grid; gap: 6px; }
  .err-k { color: var(--label); font-size: 13px; }
  .err-f { font-weight: 800; overflow-wrap: anywhere; }
  .err-do { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
  .err-do button { min-height: 40px; padding: 0 12px; border-radius: 8px; border: 0; background: var(--case); color: var(--paper); font-size: 14px; font-weight: 700; }
  .err-do button + button { background: none; color: var(--case); box-shadow: inset 0 0 0 1.5px var(--case); }
  .foot { font-size: 13px; align-items: center; }
  /* Short phones: the subtitle goes first, so the slot and the two paths stay in view. */
  @container (max-height: 640px) { .sub { display: none; } .types { font-size: 13px; } .mouth { height: 28px; } }
  @container (min-width: 820px) {
    .home {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
      grid-template-rows: auto minmax(0, 1fr) auto auto minmax(0, 1fr) auto;
      column-gap: 64px; padding: 32px 56px 28px;
    }
    .bar { grid-column: 1 / -1; }
    .hero-tape { grid-column: 2; grid-row: 2 / 6; }
    .hero-tape .tilt { width: min(92%, 480px); }
    .title { grid-column: 1; grid-row: 3; }
    h1 { font-size: clamp(60px, 7.4cqw, 92px); }
    .slot { grid-column: 1; grid-row: 4; max-width: 520px; }
    .foot { grid-row: 6; }
  }
  .safe { color: var(--sticker); }

</style>
