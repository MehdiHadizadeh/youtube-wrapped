<script lang="ts">
  // The how-to, written like the instruction card taped inside a rental case.
  let { onClose, onDemo }: { onClose: () => void; onDemo?: () => void } = $props();
  const TAKEOUT = "https://takeout.google.com/settings/takeout/custom/youtube";

  // Move focus into the sheet, keep Tab inside it, close on Escape, then hand focus back.
  let sheet: HTMLDivElement;
  $effect(() => {
    const before = document.activeElement as HTMLElement | null;
    sheet.querySelector<HTMLElement>("button")?.focus();
    return () => before?.focus();
  });
  function onKey(e: KeyboardEvent) {
    if (e.key === "Escape") { e.stopPropagation(); onClose(); return; }
    if (e.key !== "Tab") return;
    const items = [...sheet.querySelectorAll<HTMLElement>("a[href], button")];
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  const steps = [
    {
      title: "Open Google Takeout for YouTube",
      body: "Use the button at the bottom. Sign in with the account you watch YouTube on; if you use a brand account, switch to it first.",
      chips: [],
    },
    {
      title: "Pick only your history",
      body: "YouTube and YouTube Music is already selected. Open its data list and keep just these:",
      chips: ["All YouTube data included", "history", "subscriptions (optional)"],
    },
    {
      title: "Create the export",
      body: "Choose “Send download link via email”, file type .zip, then create. Leave the size as it is: history is small.",
      chips: ["Next step", ".zip", "Create export"],
    },
    {
      title: "Bring the tape here",
      body: "Google emails you a link, usually within minutes, sometimes hours. Come back to this page, download the file and drop it in as it is.",
      chips: [],
    },
  ];
</script>

<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="tape-title" tabindex="-1" bind:this={sheet} onkeydown={onKey}>
  <header class="top">
    <p class="osd">Rental instructions</p>
    <button class="x" onclick={onClose} aria-label="Close instructions">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" /></svg>
    </button>
  </header>

  <h2 id="tape-title" class="brand">Get your tape</h2>
  <ul class="facts">
    <li><b>2 min</b><span>of clicking</span></li>
    <li><b>Minutes to hours</b><span>until Google emails it</span></li>
    <li><b>1 .zip</b><span>drop it in, no unzipping</span></li>
  </ul>

  <ol class="steps">
    {#each steps as s, i}
      <li>
        <span class="num" aria-hidden="true">{i + 1}</span>
        <div class="text">
          <h3>{s.title}</h3>
          <p>{s.body}</p>
          {#if s.chips.length}
            <div class="chips">{#each s.chips as c}<span class="chip">{c}</span>{/each}</div>
          {/if}
        </div>
      </li>
    {/each}
  </ol>

  <section class="accepts" aria-labelledby="accepts-title">
    <h3 id="accepts-title">This player takes</h3>
    <ul>
      <li class="tag"><b>Takeout .zip</b><span>Several parts? Drop them all together.</span></li>
      <li class="tag"><b>watch-history.html</b><span>Takeout's default format</span></li>
      <li class="tag"><b>watch-history.json</b><span>If you picked JSON under “Multiple formats”</span></li>
    </ul>
  </section>

  <section class="good" aria-labelledby="good-title">
    <h3 id="good-title">Good to know</h3>
    <ul>
      <li>Your story only covers what Google kept. If history was paused, or set to auto-delete after 3, 18 or 36 months, older days won't be there.</li>
      <li>Watch time isn't in the export, so we count plays, days and hours of the day, never minutes watched.</li>
    </ul>
  </section>

  <p class="privacy">Your file is read inside this page, on your device. There is no server to send it to; close the tab and it's gone.</p>

  <div class="dock">
    <a class="primary" href={TAKEOUT} target="_blank" rel="noopener noreferrer">
      Open Google Takeout
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M5 2h7v7M12 2L3 11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg>
    </a>
    {#if onDemo}<button class="secondary" onclick={() => { onClose(); onDemo?.(); }}>Play the demo while you wait</button>{/if}
  </div>
</div>

<style>
  .sheet {
    position: absolute; inset: 0; z-index: 5;
    background: var(--paper); color: var(--paper-ink);
    padding: 18px 20px 0;
    display: flex; flex-direction: column; gap: 18px;
    overflow-y: auto;
  }
  .top { display: flex; justify-content: space-between; align-items: center; color: var(--paper-mute); }
  .x { width: 44px; height: 44px; display: grid; place-items: center; border: 0; background: var(--case); color: var(--paper); border-radius: 50%; }
  h2 { font-size: clamp(40px, 12cqw, 52px); }
  .facts { list-style: none; padding: 0; margin-top: -6px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  .facts li { display: grid; gap: 2px; background: var(--case); color: var(--paper); padding: 8px 10px; border-radius: 6px; }
  .facts b { font-family: var(--f-brand); font-style: italic; font-weight: 900; font-size: 15px; line-height: 1.1; color: var(--sticker); }
  .facts span { font-size: 12.5px; line-height: 1.3; opacity: 0.85; }

  .steps { list-style: none; padding: 0; display: grid; gap: 16px; }
  .steps li { display: grid; grid-template-columns: 48px minmax(0, 1fr); gap: 14px; align-items: start; }
  .num {
    width: 48px; height: 48px; border-radius: 50%;
    display: grid; place-items: center;
    background: var(--label); color: var(--case);
    font-family: var(--f-sticker); font-size: 24px;
    transform: rotate(-8deg);
    box-shadow: 0 4px 10px rgb(0 0 0 / 0.18);
  }
  .text { display: grid; gap: 6px; padding-top: 2px; }
  h3 { font-family: var(--f-brand); font-weight: 800; font-size: 19px; line-height: 1.2; }
  .text p { font-size: 15.5px; line-height: 1.45; color: #2b2b33; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
  .chip { background: #e6e6ee; border: 1px solid #cfcfda; border-radius: 999px; padding: 4px 10px; font-size: 13.5px; font-weight: 600; }

  .accepts h3, .good h3 { margin-bottom: 10px; }
  .accepts ul { list-style: none; padding: 0; display: grid; gap: 8px; }
  .tag {
    display: grid; gap: 2px; padding: 10px 12px;
    background: var(--case); color: var(--paper); border-left: 0; border-radius: 4px;
  }
  .tag b { font-family: var(--f-hand); font-weight: 400; font-size: 22px; color: var(--sticker); }
  .tag span { font-size: 14px; opacity: 0.85; }
  .good ul { padding-left: 1.1em; display: grid; gap: 8px; font-size: 15px; line-height: 1.45; color: #2b2b33; }
  .privacy { font-size: 14px; line-height: 1.45; color: var(--paper-mute); }
  /* The one thing to do next stays in reach while the steps scroll. */
  .dock { position: sticky; bottom: 0; flex: none; display: grid; gap: 8px; padding: 10px 0 max(20px, env(safe-area-inset-bottom)); background: var(--paper); box-shadow: 0 -12px 18px var(--paper); }
  .dock .primary {
    display: flex; align-items: center; justify-content: center; gap: 10px; min-height: 56px; border-radius: 10px;
    background: var(--case); color: var(--sticker); text-decoration: none;
    font-family: var(--f-brand); font-style: italic; font-weight: 900; font-stretch: 115%; font-size: 21px;
  }
  .dock .secondary { min-height: 44px; border-radius: 10px; border: 1.5px solid var(--case); background: none; color: var(--case); font-size: 15px; font-weight: 700; }
</style>
