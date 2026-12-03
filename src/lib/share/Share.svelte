<script lang="ts">
  import { drawCard, ensureFonts, loadImage, toBlob, type CardOptions } from "./card";
  import { thumbUrl, type StoryData } from "../story/slides";

  let { data, onBack }: { data: StoryData; onBack: () => void } = $props();

  let canvas: HTMLCanvasElement;
  let opts = $state<CardOptions>({ names: true, archetype: true, peak: true, thumb: true });
  let ready = $state(false);
  let status = $state("");
  const filename = $derived(`youtube-wrapped-${data.label.replace(" ", "-")}.png`);
  const canShareFiles = typeof navigator !== "undefined" && typeof navigator.canShare === "function";

  // Only when the viewer chose pictures: the top creator's channel picture from our
  // relay, or else their most-played video's thumbnail.
  const RELAY = import.meta.env.VITE_CHANNEL_RELAY as string | undefined;
  const top = data.report.topChannels[0];
  const topVideo = top?.video?.id;
  const channelId = (top?.url ?? top?.key)?.match(/\/channel\/(UC[A-Za-z0-9_-]{22})/)?.[1];
  const thumb = !data.thumbs
    ? Promise.resolve(null)
    : (RELAY && channelId ? loadImage(`${RELAY}/v1/avatar/${channelId}`) : Promise.resolve(null)).then(
        (img) => img ?? (topVideo ? loadImage(thumbUrl(topVideo)) : null),
      );

  $effect(() => {
    const o = { ...opts };
    Promise.all([ensureFonts(), thumb]).then(([, img]) => {
      drawCard(canvas, data, o, img);
      ready = true;
    });
  });

  async function save() {
    const blob = await toBlob(canvas);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    status = "Saved to your downloads.";
  }

  async function share() {
    const blob = await toBlob(canvas);
    const file = new File([blob], filename, { type: "image/png" });
    if (!navigator.canShare?.({ files: [file] })) return save();
    try {
      await navigator.share({ files: [file], title: `My ${data.label} on YouTube` });
      status = "Shared.";
    } catch {
      status = "";
    }
  }
</script>

<section class="share f-case" aria-labelledby="share-title">
  <header class="osd bar">
    <button class="back osd" onclick={onBack}>Back</button>
    <span>Tape case · {data.label}</span>
  </header>
  <h2 id="share-title" class="brand">Your card</h2>
  <p class="intro">Check what it shows. Nothing leaves this device until you save or share it yourself.</p>

  <div class="preview" class:ready>
    <canvas bind:this={canvas} aria-label="Preview of your share card"></canvas>
  </div>

  <fieldset class="opts">
    <legend class="vh">What the card shows</legend>
    <label><input type="checkbox" bind:checked={opts.names} /> Creator names</label>
    <label><input type="checkbox" bind:checked={opts.archetype} /> Your genre</label>
    <label><input type="checkbox" bind:checked={opts.peak} /> Peak hour</label>
    {#if data.thumbs && (channelId || topVideo)}<label><input type="checkbox" bind:checked={opts.thumb} /> Creator picture</label>{/if}
  </fieldset>

  <div class="actions">
    {#if canShareFiles}<button class="primary osd" onclick={share} disabled={!ready}>Share</button>{/if}
    <button class={canShareFiles ? "secondary osd" : "primary osd"} onclick={save} disabled={!ready}>Save PNG</button>
  </div>
  <p class="osd status" aria-live="polite">{status}</p>
</section>

<style>
  .share {
    position: absolute; inset: 0; overflow-y: auto;
    display: flex; flex-direction: column; gap: 14px;
    padding: 18px 20px 24px;
  }
  .bar { display: flex; justify-content: space-between; align-items: center; font-size: 12px; }
  .back { background: none; border: 1.5px solid currentColor; border-radius: 4px; padding: 4px 8px; font-size: 11px; }
  h2 { font-size: 40px; color: var(--sticker); }
  .intro { font-size: 15px; opacity: 0.85; }
  .preview { align-self: center; width: min(62%, 260px); aspect-ratio: 9 / 16; background: var(--case-2); border-radius: 10px; overflow: hidden; flex: none; }
  .preview canvas { width: 100%; height: 100%; display: block; opacity: 0; transition: opacity 0.3s; }
  .preview.ready canvas { opacity: 1; }
  .opts { border: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 8px 16px; justify-content: center; }
  .opts label { display: flex; align-items: center; gap: 8px; font-size: 15px; font-weight: 600; min-height: 44px; }
  .opts input { width: 20px; height: 20px; accent-color: var(--sticker); }
  .actions { display: grid; gap: 10px; margin-top: auto; }
  .actions button { min-height: 56px; border: 0; border-radius: 10px; font-size: 18px; }
  .actions button:disabled { opacity: 0.5; cursor: progress; }
  .primary { background: var(--sticker); color: var(--case); }
  .secondary { background: var(--case-2); color: var(--paper); }
  .status { text-align: center; font-size: 12px; min-height: 1.3em; color: var(--sticker); }
</style>
