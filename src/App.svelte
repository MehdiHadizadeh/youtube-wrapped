<script lang="ts">
  import Home from "./lib/ui/Home.svelte";
  import Loading from "./lib/ui/Loading.svelte";
  import Ready from "./lib/ui/Ready.svelte";
  import Story from "./lib/story/Story.svelte";
  import Share from "./lib/share/Share.svelte";
  import { ingest, type IngestError } from "./lib/ingest/client";
  import type { Done, Found } from "./lib/ingest/types";
  import { buildStory, mergeSearches, type Scope } from "./lib/story/slides";
  import { demoFiles } from "./lib/demo/sample";

  type Phase = "home" | "loading" | "ready" | "story" | "share";

  // Dates and hours follow the viewer's own device clock.
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  let phase = $state<Phase>("home");
  let error = $state<string | null>(null);
  let rejected = $state("");
  let data = $state.raw<Done | null>(null);
  let scope = $state<Scope>("all");
  let withSearch = $state(false);
  // Pictures are on by default; the tape picker has a switch to turn them off.
  let thumbs = $state(true);
  /** True while the synthetic demo tape is loaded instead of a real export. */
  let demo = $state(false);

  let count = $state(0);
  let label = $state("");
  let parse = $state<{ done: number; total: number } | null>(null);
  let found = $state<Found[]>([]);
  let source = $state("");

  const MESSAGES: Record<IngestError["code"], string> = {
    NOTHING: "That doesn't look like a Google Takeout export. Drop the .zip Google emailed you, or the watch-history file inside it.",
    NO_WATCH: "This part of your export has no watch history. If Google split it into several .zip files, drop all the parts together. Otherwise, export again with “history” selected.",
    EMPTY: "Your watch history is empty. If history was paused all year, there's nothing to wrap.",
    READ: "The file couldn't be read. If it's a split archive, drop all the parts together.",
  };

  // Deep links: ?demo opens the demo tape (shareable, no upload needed). On the demo,
  // &scope=2026|all, &phase=story|share and &slide=N jump straight to a screen.
  const link = new URLSearchParams(location.search);
  let start = $state(0);
  let hold = $state(false);
  // The link is read once: a later demo play or eject starts from the beginning.
  let linkUsed = false;
  function applyLink() {
    if (!demo || linkUsed) return;
    linkUsed = true;
    if (link.size) history.replaceState(null, "", location.pathname);
    const sc = link.get("scope");
    if (sc === "all") scope = "all";
    else if (sc && data?.analysis.years.includes(+sc)) scope = +sc;
    const ph = link.get("phase");
    if (ph === "story" || ph === "share") phase = ph;
    start = Math.max(0, +(link.get("slide") ?? 0) || 0);
    hold = link.has("hold");
  }
  if (link.has("demo")) queueMicrotask(() => onDemo());

  function onDemo() {
    onFiles(demoFiles(), true);
  }

  function eject() {
    data = null; start = 0; hold = false; phase = "home";
  }

  async function onFiles(files: File[], isDemo = false) {
    demo = isDemo;
    start = 0; hold = false;
    if (isDemo) withSearch = true;
    error = null;
    phase = "loading";
    count = 0; label = ""; parse = null; found = [];
    const mb = files.reduce((a, f) => a + f.size, 0) / 1048576;
    source = isDemo ? "Demo tape" : `${files.length > 1 ? `${files.length} files` : files[0]?.name ?? ""} · ${mb < 0.1 ? "<0.1" : mb.toFixed(1)} MB`;
    try {
      data = await ingest(files, timeZone, (p) => {
        if (p.stage === "read") { label = p.label; parse = null; }
        else if (p.stage === "parse") parse = { done: p.done, total: p.total };
        else if (p.stage === "count") count = p.count;
        else if (p.stage === "found") found = [...p.found];
        else if (p.stage === "analyze") label = "rewinding";
      });
      scope = data.analysis.years[0];
      phase = "ready";
      applyLink();
    } catch (e) {
      error = MESSAGES[(e as IngestError).code] ?? MESSAGES.READ;
      rejected = files.map((f) => f.name).join(", ");
      phase = "home";
    }
  }

  let story = $derived.by(() => {
    if (!data) return null;
    const a = data.analysis;
    const report = scope === "all" ? a.all : a.perYear[scope];
    if (!report) return null;
    const search = withSearch ? (scope === "all" ? mergeSearches(data.searches) : data.searches[scope] ?? null) : null;
    const years = a.years.map((y) => ({ year: y, plays: a.perYear[y].totals.videos }));
    return buildStory(scope, report, search, years, thumbs, demo);
  });
</script>

<main class="stage" class:story={phase === "story"}>
  {#if phase === "home"}
    <Home onFiles={(f) => onFiles(f)} {onDemo} {error} {rejected} />
  {:else if phase === "loading"}
    <Loading {count} {label} {parse} {found} {source} />
  {:else if phase === "ready" && data}
    <Ready {data} {demo} bind:scope bind:withSearch bind:thumbs {timeZone} onPlay={() => (phase = "story")} onEject={eject} />
  {:else if phase === "story" && story}
    <Story slides={story.slides} data={story.data} {timeZone} {start} {hold} onShare={(at) => { start = at; phase = "share"; }} onExit={() => { start = 0; hold = false; phase = "ready"; }} onEject={eject} />
  {:else if phase === "share" && story}
    {#key scope}
      <Share data={story.data} {demo} years={data?.analysis.years ?? []} {scope}
        onBack={() => { hold = true; phase = "story"; }}
        onReplay={() => { start = 0; hold = false; phase = "story"; }}
        onScope={(s) => { scope = s; }}
        onEject={eject} />
    {/key}
  {/if}
</main>

<style>
  .stage {
    position: relative;
    width: 100%;
    height: 100dvh;
    overflow: hidden;
    container-type: size;
    isolation: isolate;
  }
  /* Past phone width the app sits on a stage: the story keeps a 9:16 screen sized by the
     window's height; the other screens widen, and split into two columns from 1000px. */
  @media (min-width: 560px) and (min-height: 560px) {
    .stage {
      width: min(440px, 100vw - 48px);
      height: min(100dvh - 48px, 920px);
      margin: 24px auto;
      border-radius: 28px;
      box-shadow: 0 30px 80px rgb(0 0 0 / 0.6), 0 0 0 1px rgb(255 255 255 / 0.06);
    }
    .stage.story { overflow: visible; width: min(100vw - 48px, (min(100dvh - 48px, 960px)) * 9 / 16); height: min(100dvh - 48px, 960px); }
  }
  @media (min-width: 700px) and (min-height: 560px) {
    .stage:not(.story) { width: min(640px, 100vw - 64px); }
  }
  @media (min-width: 1000px) and (min-height: 560px) {
    .stage:not(.story) { width: min(1180px, 100vw - 80px); height: min(100dvh - 64px, 820px); margin: 32px auto; }
  }
</style>
