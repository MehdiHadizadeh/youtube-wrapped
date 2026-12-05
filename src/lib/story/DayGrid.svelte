<script lang="ts">
  // The year as twelve strips, one per month, like the level meters on a tape deck: each
  // bar is a day and its height is that day's plays. The busiest day is orange and the
  // longest streak is underlined in yellow.
  let { year, daily, busiest = null, streak = null }: {
    year: number;
    daily: [number, number][];
    busiest?: number | null;
    streak?: { start: number; end: number } | null;
  } = $props();

  const DAY = 86400000;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" });

  type Bar = { h: number; on: boolean; top: boolean; run: boolean; title: string };

  let months = $derived.by(() => {
    const counts = new Map(daily);
    // Square root keeps one huge day from flattening every other bar.
    const max = Math.sqrt(Math.max(1, ...daily.map(([, n]) => n)));
    return MONTHS.map((name, m) => {
      const first = Date.UTC(year, m, 1);
      const days = Math.round((Date.UTC(year, m + 1, 1) - first) / DAY);
      const bars: Bar[] = [];
      let total = 0;
      for (let d = 0; d < days; d++) {
        const key = first + d * DAY;
        const n = counts.get(key) ?? 0;
        total += n;
        bars.push({
          h: n ? Math.max(8, (Math.sqrt(n) / max) * 100) : 0,
          on: n > 0,
          top: key === busiest,
          run: !!streak && key >= streak.start && key <= streak.end,
          title: `${fmt.format(key)}: ${n} plays`,
        });
      }
      return { name, bars, total };
    });
  });
</script>

<div class="strips" role="img" aria-label="Plays on each day of {year}, one row per month">
  {#each months as mo, m}
    <div class="row" class:quiet={mo.total === 0} style:--d="{m * 35}ms">
      <span class="name">{mo.name}</span>
      <span class="bars">
        {#each mo.bars as b}<i class:on={b.on} class:top={b.top} class:run={b.run} style:--h="{b.h}%" title={b.title}></i>{/each}
      </span>
      <span class="total">{mo.total ? mo.total.toLocaleString("en-US") : ""}</span>
    </div>
  {/each}
</div>
<div class="legend" aria-hidden="true">
  <span class="key"><i class="sw bar"></i> plays that day</span>
  {#if streak}<span class="key"><i class="sw run"></i> streak</span>{/if}
  {#if busiest}<span class="key"><i class="sw top"></i> busiest day</span>{/if}
</div>

<style>
  .strips { display: grid; grid-template-rows: repeat(12, minmax(0, 1fr)); gap: 5px; height: min(56cqh, 500px); }
  .row { display: grid; grid-template-columns: 34px minmax(0, 1fr) 46px; align-items: end; gap: 8px; min-height: 0; }
  .row.quiet { opacity: 0.4; }
  .name { font-family: var(--f-brand); font-weight: 900; font-style: italic; font-stretch: 110%; font-size: 14px; line-height: 1; align-self: center; }
  .bars { height: 100%; display: grid; grid-template-columns: repeat(31, minmax(0, 1fr)); gap: 1.5px; align-items: end; border-bottom: 1px solid rgb(247 247 242 / 0.3); }
  .bars i { display: block; height: 2px; background: rgb(247 247 242 / 0.22); border-radius: 1px 1px 0 0; }
  .bars i.on { height: var(--h); background: var(--paper); }
  .bars i.run { box-shadow: 0 3px 0 var(--sticker); }
  .bars i.on.run { background: var(--sticker); }
  .bars i.top { background: var(--label); box-shadow: 0 0 0 1.5px var(--paper); }
  .total { font-size: 12px; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; align-self: center; opacity: 0.9; }
  .legend { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 13px; font-weight: 700; }
  .key { display: inline-flex; align-items: center; gap: 5px; }
  .sw { display: block; width: 6px; height: 12px; border-radius: 1px; }
  .sw.bar { background: var(--paper); }
  .sw.run { background: var(--sticker); }
  .sw.top { background: var(--label); }
  @media (prefers-reduced-motion: no-preference) {
    .bars i.on { animation: rise 0.5s var(--ease-out) both; animation-delay: var(--d); transform-origin: bottom; }
  }
  @keyframes rise { from { transform: scaleY(0); } }
</style>
