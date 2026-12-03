<script lang="ts">
  // The year as twelve small month calendars (Monday first), like a wall planner.
  // Brighter squares mean more plays; the busiest day is orange, the longest streak
  // is outlined in yellow.
  let { year, daily, busiest = null, streak = null }: {
    year: number;
    daily: [number, number][];
    busiest?: number | null;
    streak?: { start: number; end: number } | null;
  } = $props();

  const DAY = 86400000;
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  type Cell = { pad: boolean; level: number; top: boolean; run: boolean; title: string };

  let months = $derived.by(() => {
    const counts = new Map(daily);
    const values = daily.map(([, n]) => n).filter((n) => n > 0).sort((a, b) => a - b);
    // Quartile cut points, so one huge day doesn't wash out the rest.
    const q = (p: number) => values[Math.min(values.length - 1, Math.floor(p * values.length))] ?? 1;
    const cuts = [q(0.25), q(0.5), q(0.75)];
    const level = (n: number) => (n <= 0 ? 0 : n <= cuts[0] ? 1 : n <= cuts[1] ? 2 : n <= cuts[2] ? 3 : 4);
    const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short" });

    return MONTHS.map((name, m) => {
      const first = Date.UTC(year, m, 1);
      const days = Math.round((Date.UTC(year, m + 1, 1) - first) / DAY);
      const lead = (new Date(first).getUTCDay() + 6) % 7;
      const cells: Cell[] = Array.from({ length: lead }, () => ({ pad: true, level: 0, top: false, run: false, title: "" }));
      let total = 0;
      for (let d = 0; d < days; d++) {
        const key = first + d * DAY;
        const n = counts.get(key) ?? 0;
        total += n;
        cells.push({
          pad: false,
          level: level(n),
          top: key === busiest,
          run: !!streak && key >= streak.start && key <= streak.end,
          title: `${fmt.format(key)}: ${n} plays`,
        });
      }
      return { name, cells, total };
    });
  });
</script>

<div class="cal" role="img" aria-label="Plays on each day of {year}, month by month">
  {#each months as mo}
    <div class="month" class:quiet={mo.total === 0}>
      <p class="name">{mo.name}</p>
      <div class="days">
        {#each mo.cells as c}<i class:pad={c.pad} class="l{c.level}" class:top={c.top} class:run={c.run} title={c.title}></i>{/each}
      </div>
    </div>
  {/each}
</div>
<div class="legend" aria-hidden="true">
  <span class="key">fewer <i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> more</span>
  {#if streak}<span class="key"><i class="sw run"></i> streak</span>{/if}
  {#if busiest}<span class="key"><i class="sw top"></i> busiest day</span>{/if}
</div>

<style>
  .cal { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 10px; }
  .month { display: grid; gap: 4px; }
  .month.quiet { opacity: 0.45; }
  .name { font-family: var(--f-brand); font-weight: 900; font-style: italic; font-stretch: 115%; font-size: 15px; line-height: 1; }
  .days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 2px; }
  i { display: block; aspect-ratio: 1; border-radius: 2px; }
  .pad { visibility: hidden; }
  .l0 { background: rgb(255 255 255 / 0.12); }
  .l1 { background: rgb(247 247 242 / 0.35); }
  .l2 { background: rgb(247 247 242 / 0.62); }
  .l3 { background: var(--paper); }
  .l4 { background: var(--sticker); }
  .run { box-shadow: 0 0 0 1.5px var(--sticker); }
  .top { background: var(--label) !important; box-shadow: 0 0 0 2px var(--paper); position: relative; z-index: 1; }
  .legend { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: 13px; font-weight: 700; }
  .key { display: inline-flex; align-items: center; gap: 4px; }
  .key i { width: 11px; height: 11px; }
  .sw.run { background: transparent; box-shadow: inset 0 0 0 1.5px var(--sticker); }
  .sw.top { background: var(--label); }
  @media (prefers-reduced-motion: no-preference) {
    .month { animation: drop 0.45s var(--ease-out) both; }
    .month:nth-child(3n + 2) { animation-delay: 60ms; }
    .month:nth-child(3n) { animation-delay: 120ms; }
  }
  @keyframes drop { from { opacity: 0; transform: translateY(8px); } }
</style>
