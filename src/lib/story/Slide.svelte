<script lang="ts">
  import type { Slide, StoryData } from "./slides";
  import Thumb from "../ui/Thumb.svelte";
  import DayGrid from "./DayGrid.svelte";
  import Avatar from "../ui/Avatar.svelte";
  import Cassette from "../ui/Cassette.svelte";
  import { num, pct, monthName, weekdayName, weekdayShort, hh, partOfDay, makeFmt, clockOf, countUp } from "../format";

  let { slide, data, timeZone, onShare, onReplay, onYears }: {
    slide: Slide; data: StoryData; timeZone: string;
    onShare: () => void; onReplay: () => void; onYears: () => void;
  } = $props();

  let fmt = $derived(makeFmt(timeZone));
  let r = $derived(data.report);
  let all = $derived(data.scope === "all");
  let live = $derived(r.totals.videos - r.totals.removed);
  let when = $derived(all ? `Since ${fmt.monthYear(r.start)}` : "This year");
  let showRule = $state(false);
  // Big names shrink to fit their longest word, so a word never breaks mid-way.
  const longest = (name: string) => Math.max(6, ...name.split(/s+/).map((w) => w.length));
  const vid = (url: string) => url.match(/[?&]v=([\w-]+)/)?.[1] ?? url.match(/(?:shorts\/|youtu\.be\/)([\w-]+)/)?.[1] ?? null;

  let daysOffered = $derived.by(() => {
    const span = Math.round((r.end - r.start) / 86400000) + 1;
    if (all) return { n: span, partial: false };
    const y = data.scope as number;
    const full = Math.round((Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 86400000);
    return span < full - 14 ? { n: span, partial: true } : { n: full, partial: false };
  });
  let busiest = $derived(r.volume.reduce((a, b) => (b.count > a.count ? b : a), r.volume[0]));
  let quietest = $derived(r.volume.filter((m) => m.count > 0).reduce((a, b) => (b.count < a.count ? b : a), busiest));
  let maxMonth = $derived(Math.max(1, ...r.volume.map((m) => m.count)));
  let maxDay = $derived(Math.max(1, ...r.weekdays));
  let bigYear = $derived(data.years.reduce((a, b) => (b.plays > a.plays ? b : a), data.years[0] ?? { year: 0, plays: 0 }));
  let maxYear = $derived(Math.max(1, ...data.years.map((y) => y.plays)));
  let top = $derived(r.topChannels[0]);
  let newThisYear = $derived(!all && top && new Date(top.first).getUTCFullYear() === data.scope);
</script>

<div class="slide f-{slide.field}" class:scan={slide.field === "signal"}>
  {#if slide.kind === "year"}
    <p class="hand lead">{when} you pressed play</p>
    <p class="brand hero" style="--n:{num(r.totals.videos).length}" use:countUp={{ to: r.totals.videos }}>{num(r.totals.videos)}</p>
    <p class="hand lead">times.</p>
    <div class="row">
      <div class="lab tilt-l">
        <p class="cap mute">Showed up on</p>
        <p class="brand mid">{num(r.totals.activeDays)}</p>
        <p class="cap">of {num(daysOffered.n)} days{daysOffered.partial ? " in your file" : ""}</p>
      </div>
      {#if r.streak && r.streak.days >= 2}
        <div class="stk sticker tilt-r" style="background:var(--sticker);color:var(--case)">
          <span class="s-sm">Longest<br />streak</span><b class="s-lg">{r.streak.days}</b><span class="s-sm">days</span>
        </div>
      {/if}
    </div>
    {#if r.streak && r.streak.days >= 2}<p class="note foot">Streak: {fmt.dayKey(r.streak.start, all)} to {fmt.dayKey(r.streak.end, all)}</p>{/if}

  {:else if slide.kind === "grid"}
    <p class="hand lead">Your year, day by day</p>
    <dl class="facts">
      {#if r.busiestDay}<div class="fact top"><dt>Busiest day</dt><dd>{fmt.dayKey(r.busiestDay.key)} · {num(r.busiestDay.count)}</dd></div>{/if}
      <div class="fact"><dt>Busiest month</dt><dd>{monthName(busiest.month).slice(0, 3)} · {num(busiest.count)}</dd></div>
      {#if r.streak && r.streak.days >= 2}<div class="fact run"><dt>Streak</dt><dd>{r.streak.days} days</dd></div>{/if}
    </dl>
    <DayGrid year={data.scope as number} daily={r.daily} busiest={r.busiestDay?.key ?? null} streak={r.streak && r.streak.days >= 2 ? r.streak : null} />

  {:else if slide.kind === "shorts"}
    {@const sf = r.shortsFeed}
    {@const share = sf.plays / Math.max(1, r.totals.videos)}
    <p class="hand lead">And then there was the scroll</p>
    <p class="brand hero" style="--n:{num(sf.plays).length}" use:countUp={{ to: sf.plays }}>{num(sf.plays)}</p>
    <p class="body-lg">plays were Shorts.</p>
    <div class="split" aria-label="{pct(share)} of your plays were Shorts">
      <span class="sh" style:width="{Math.max(18, share * 100)}%"><b>Shorts {pct(share)}</b></span>
      <span class="rest"><b>Videos</b></span>
    </div>
    <p class="cap">{num(sf.certain)} for sure, the rest from how fast you swiped.</p>
    {#if sf.top.length}
      <ol class="tiles" aria-label="The creators you swiped through most">
        {#each sf.top.slice(0, 3) as c, k}
          <li class="tile" style:--d="{300 + k * 110}ms">
            <span class="tile-rank osd">#{k + 1}</span>
            <Avatar url={c.url ?? c.key} name={c.name} size={52} on={data.thumbs} />
            <span class="tile-name" dir="auto">{c.name}</span>
            <span class="tile-n osd">{num(c.count)} swipes</span>
          </li>
        {/each}
      </ol>
    {/if}
    {#if sf.longest}<p class="note foot">Longest scroll: {num(sf.longest.count)} in a row, {fmt.date(sf.longest.start)}</p>{/if}

  {:else if slide.kind === "first" && r.firstPlay}
    {@const f = r.firstPlay}
    <p class="hand lead">{all ? "The first tape in your file" : `Your first play of ${data.label}`}</p>
    <p class="brand mid-xl">{fmt.date(f.t)}, {fmt.time(f.t)}</p>
    <Thumb id={f.id} alt="" on={data.thumbs} tilt={-1.5} title={f.title} channel={f.channel ?? ""} />
    <div class="lab tilt-r wide">
      <p class="hand title" dir="auto">{f.title}</p>
      {#if f.channel}<p class="cap mute" dir="auto">{f.channel}</p>{/if}
    </div>

  {:else if slide.kind === "hour" && r.peak}
    {@const hours = Array.from({ length: 24 }, (_, h) => r.heat.reduce((a, row) => a + row[h], 0))}
    {@const top = Math.max(1, ...hours)}
    <p class="hand lead">Your timer was set to</p>
    <!-- The VCR's timer screen: the day and time it is set to, and the whole day underneath,
         one bar per hour, so you can see the habit around the peak. -->
    <div class="vcr" role="img" aria-label="Busiest at {hh(r.peak.hour)} on {weekdayName(r.peak.weekday)}s; plays by hour of the day">
      <div class="vcr-top osd"><span><i class="rec"></i>Timer rec</span><span>Weekly</span></div>
      <div class="vcr-set">
        <span class="osd vcr-day">{weekdayShort(r.peak.weekday)}</span>
        <span class="brand vcr-clock">{hh(r.peak.hour)}</span>
      </div>
      <div class="hours">
        {#each hours as n, h}<i class:pk={h === r.peak.hour} style:--h="{Math.max(4, (n / top) * 100)}%"></i>{/each}
      </div>
      <div class="hours-axis osd"><span>00</span><span>06</span><span>12</span><span>18</span><span>23</span></div>
    </div>
    <p class="body-lg">{r.peak.hour < 5 ? `${weekdayName(r.peak.weekday)} after midnight was yours.` : `${weekdayName(r.peak.weekday)} ${partOfDay(r.peak.hour)} were yours.`} {pct(r.night.evening)} of your plays started after 22:00.</p>
    {#if r.night.latest}<p class="hand foot-hand foot">Latest night: {clockOf(r.night.latest.minute)}, {fmt.day(r.night.latest.t)}.</p>{/if}

  {:else if slide.kind === "binge" && r.sessions.longest}
    {@const s = r.sessions.longest}
    {@const mins = Math.round((s.end - s.start) / 60000)}
    <p class="hand lead">Your longest sitting</p>
    <p class="brand hero dur" style="--n:7">{#if mins >= 60}{Math.floor(mins / 60)}<span class="unit-lg">h</span>{/if}{mins % 60}<span class="unit-lg">min</span></p>
    <p class="cap">{fmt.date(s.start)}. Regular videos, never more than 30 minutes apart; Shorts not counted.</p>
    <!-- Read like a deck's display: when it started, how long it ran, when it stopped. -->
    <div class="deckline">
      <div class="dk"><span class="osd">Start</span><b>{fmt.time(s.start)}</b></div>
      <div class="dk run"><span class="osd">Videos</span><b>{s.count}</b></div>
      <div class="dk"><span class="osd">Stop</span><b>{fmt.time(s.end)}</b></div>
    </div>
    <div class="pair">
      <div class="pair-item">
        <Thumb id={vid(s.first.url)} alt="" on={data.thumbs} tilt={-2} title={s.first.title} />
        <p class="cap">Started with</p>
        <p class="clip" dir="auto">{s.first.title}</p>
      </div>
      <div class="pair-item">
        <Thumb id={vid(s.last.url)} alt="" on={data.thumbs} tilt={1.5} title={s.last.title} />
        <p class="cap">Ended on</p>
        <p class="clip" dir="auto">{s.last.title}</p>
      </div>
    </div>
    {#if r.sessions.binges > 1}<p class="note foot">{num(r.sessions.binges)} sittings of two hours or more</p>{/if}

  {:else if slide.kind === "months"}
    <p class="hand lead">Your busiest month</p>
    <p class="brand big">{monthName(busiest.month)}</p>
    <p class="body-lg">{num(busiest.count)} plays. The quietest was {monthName(quietest.month)}, with {num(quietest.count)}.</p>
    <div class="bars months" aria-label="Plays by month">
      {#each r.volume as m}
        <div class="bar-col">
          <i style:height="{Math.max(3, (m.count / maxMonth) * 100)}%" class:peak={m.month === busiest.month}></i>
          <span class="axis">{monthName(m.month)[0]}</span>
        </div>
      {/each}
    </div>

  {:else if slide.kind === "years"}
    <p class="hand lead">Your biggest year</p>
    <p class="brand hero" style="--n:4">{bigYear.year}</p>
    <p class="body-lg">{num(bigYear.plays)} plays in one year. Here is every year on the tape.</p>
    <div class="bars months" style="--cols:{data.years.length}" aria-label="Plays by year">
      {#each [...data.years].sort((a, b) => a.year - b.year) as y}
        <div class="bar-col">
          <i style:height="{Math.max(3, (y.plays / maxYear) * 100)}%" class:peak={y.year === bigYear.year}></i>
          <span class="axis">’{String(y.year).slice(2)}</span>
        </div>
      {/each}
    </div>

  {:else if slide.kind === "ads"}
    {@const a = r.ads}
    <p class="osd brk">Commercial break</p>
    <p class="hand lead">Before your feature presentation, you sat through</p>
    <p class="brand hero ads" style="--n:{num(a.count).length}" use:countUp={{ to: a.count }}>{num(a.count)}</p>
    <p class="hand lead">ads.</p>
    <div class="row">
      <div class="lab tilt-l">
        <p class="brand mid">{Math.round(a.per100)}</p>
        <p class="cap">for every 100 videos</p>
      </div>
      {#if a.top[0]}
        <div class="stk sticker tilt-r" style="background:var(--label);color:var(--case)"><span class="s-sm">Seen</span><b class="s-lg">{a.top[0].count}×</b><span class="s-sm">same ad</span></div>
      {/if}
    </div>
    {#if a.top[0]}
      <div class="ad-tv"><Thumb id={vid(a.top[0].url)} alt="" on={data.thumbs} tilt={-2} title={a.top[0].title.replace(/^\S+\s/, "")} channel="Ad" /><p class="cap">The one you saw {a.top[0].count} times</p></div>
    {/if}

  {:else if slide.kind === "shelf"}
    <p class="hand lead">Your top five</p>
    <ol class="shelf">
      <li class="spine one sealed" style="--d:360ms">
        <span class="rank brand">1</span>
        <span class="face"><span class="mystery" aria-hidden="true">?</span></span>
        <span class="name">Revealed next</span>
        <span class="plays brand"></span>
      </li>
      {#each r.topChannels.slice(1, 5) as c, k}
        <li class="spine" style="--d:{(3 - k) * 90}ms">
          <span class="rank brand">{k + 2}</span>
          <span class="face"><Avatar url={c.url ?? c.key} name={c.name} size={36} on={data.thumbs} /></span>
          <span class="name" dir="auto">{c.name}</span>
          <span class="plays brand">{num(c.count)}</span>
        </li>
      {/each}
    </ol>
    <p class="note foot">Videos per creator, {data.label}. Shorts are counted on their own slide.</p>

  {:else if slide.kind === "topone" && top}
    <p class="hand lead">Number one on your shelf</p>
    <!-- The rental box of the year's pick: a clamshell with a paper sleeve, store stickers,
         and the tape itself sliding out from behind with the creator's name on its label. -->
    <div class="vhs">
      <div class="tape-out" aria-hidden="true"><Cassette label={top.name.length > 18 ? top.name.slice(0, 17) + "…" : top.name} /></div>
      <div class="box">
        <div class="sleeve">
          <div class="sl-top osd"><span class="fmt">VHS · SP</span><span>Staff pick</span></div>
          <div class="cover-art"><span class="halo"><Avatar url={top.url ?? top.key} name={top.name} size={128} on={data.thumbs} /></span></div>
          <p class="brand sl-title" dir="auto" style:--w={longest(top.name)}>{top.name}</p>
          <p class="osd sl-specs">{pct(top.count / Math.max(1, r.totals.long))} of your videos · {newThisYear ? "new in" : "since"} {fmt.date(top.first).split(" ").slice(1).join(" ")}</p>
          <div class="sl-foot"><span class="osd">{data.label} · No. 1</span><span class="barcode" aria-hidden="true"></span></div>
        </div>
      </div>
      <span class="stk rented"><span class="s-sm">Rented</span><b>{num(top.count)}×</b></span>
      <span class="rewind osd">Be kind, rewind</span>
    </div>

  {:else if slide.kind === "rewatch" && r.rewatched[0]}
    {@const v = r.rewatched[0]}
    <p class="hand lead">On repeat</p>
    <div class="repeat">
      <Thumb id={v.id} alt="" on={data.thumbs} tilt={-2} title={v.title} channel={v.channel ?? ""} />
      <div class="stk sticker count" style="background:var(--sticker);color:var(--case)"><b class="s-lg">{v.count}×</b></div>
    </div>
    <div class="lab tilt-r wide"><p class="hand title big-title" dir="auto">{v.title}</p>{#if v.channel}<p class="cap mute" dir="auto">{v.channel}</p>{/if}</div>
    <p class="body-lg">The one video you kept coming back to.</p>

  {:else if slide.kind === "discover"}
    <p class="hand lead">New on your shelf</p>
    <p class="brand hero" style="--n:{num(r.totals.newChannels).length}" use:countUp={{ to: r.totals.newChannels }}>{num(r.totals.newChannels)}</p>
    <p class="body-lg">creators you watched for the first time this year.</p>
    <p class="osd arrivals-k">New arrivals that stuck</p>
    <ol class="arrivals">
      {#each r.discoveries.slice(0, 3) as c, i}
        <li class="arrival" style:--d="{250 + i * 120}ms">
          <span class="new-tag osd">New</span>
          <Avatar url={c.url ?? c.key} name={c.name} size={46} on={data.thumbs} />
          <span class="ar-label"><span class="ar-name" dir="auto">{c.name}</span><span class="ar-since">since {fmt.day(c.first)}</span></span>
          <span class="ar-n"><b>{num(c.count)}</b><span class="osd">plays</span></span>
        </li>
      {/each}
    </ol>

  {:else if slide.kind === "loyal" && r.loyal[0]}
    {@const c = r.loyal[0]}
    <p class="hand lead">Your longest relationship</p>
    <div class="who">
      <Avatar url={c.url ?? c.key} name={c.name} size={112} on={data.thumbs} />
      <p class="brand big name1" dir="auto" style:--w={longest(c.name)}>{c.name}</p>
    </div>
    <p class="body-lg">From {fmt.date(c.first)} to {fmt.date(c.last)}: {num(c.total)} plays.</p>
    {#if r.ghosts[0]}<p class="note foot" dir="auto">You ghosted <bdi>{r.ghosts[0].name}</bdi> after {num(r.ghosts[0].total)} plays. Last seen {fmt.date(r.ghosts[0].last)}.</p>{/if}

  {:else if slide.kind === "search" && data.search}
    {@const s = data.search}
    <p class="hand lead">You asked YouTube</p>
    <p class="brand hero" style="--n:{num(s.count).length}" use:countUp={{ to: s.count }}>{num(s.count)}</p>
    <p class="hand lead">questions.</p>
    <div class="labels">
      {#if s.first}<div class="lab tilt-l"><p class="cap mute">First search, {all ? fmt.date(s.first.t) : fmt.day(s.first.t)}</p><p class="hand title" dir="auto">{s.first.query}</p></div>{/if}
      {#if s.top}<div class="lab tilt-r indent"><p class="cap mute">Asked {s.top.n} times</p><p class="hand title" dir="auto">{s.top.query}</p></div>{/if}
    </div>
    <p class="note foot">Never shown on your share card.</p>

  {:else if slide.kind === "verdict"}
    <p class="osd kick">Genre</p>
    <h2 class="brand big verdict">{data.archetype.name}</h2>
    <p class="body-lg quote" dir="auto">{data.archetype.line}</p>
    {#if data.archetype.scores?.length}
      <div class="meter" role="list" aria-label="Your strongest habits, out of 100">
        <p class="osd meter-k">Your habits, out of 100</p>
        {#each data.archetype.scores as sc, k}
          <div class="m-row" class:lead={k === 0} role="listitem" style:--v="{sc.value}%" style:--d="{200 + k * 120}ms">
            <span class="m-name">{sc.name}</span><span class="m-bar"><i></i></span><b class="m-val">{sc.value}</b>
          </div>
        {/each}
      </div>
    {:else}
      <div class="labels">
        {#each data.archetype.facts.filter((f) => f !== data.archetype.line) as f, i}
          <div class="lab {i % 2 ? 'tilt-r indent' : 'tilt-l'}"><p class="hand title">{f}</p></div>
        {/each}
      </div>
    {/if}
    <button class="rule" aria-expanded={showRule} onclick={() => (showRule = !showRule)}>{showRule ? "Hide the rule" : "How we decided"}</button>
    {#if showRule}<p class="rulebox" role="note">{data.archetype.rule}</p>{/if}

  {/if}
</div>

<style>
  .slide {
    position: absolute; inset: 0;
    display: flex; flex-direction: column; justify-content: center; gap: 14px;
    padding: 84px 20px 64px;
    overflow: hidden;
  }
  .slide > * { position: relative; z-index: 2; }
  .slide > .foot { position: absolute; left: 20px; right: 20px; bottom: 22px; }

  /* Readable sizes: handwriting only large, data in Archivo, pixel type only for short labels. */
  .lead { font-size: 26px; }
  .hero { font-size: min(calc(118cqw / var(--n, 5)), 124px); }
  .big { font-size: clamp(40px, 13cqw, 58px); text-wrap: balance; }
  .mid { font-size: 44px; }
  .mid-xl { font-size: clamp(30px, 9cqw, 40px); }
  .unit-lg { font-size: 0.4em; letter-spacing: 0; }
  .unit-md { font-size: 0.45em; letter-spacing: 0; white-space: nowrap; }
  .facts { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); gap: 6px; margin: 0; }
  .fact { display: grid; gap: 1px; background: var(--case); color: var(--paper); padding: 6px 8px 7px; border-radius: 4px; }
  .fact dt { font-size: 12px; font-weight: 700; opacity: 0.75; }
  .fact dd { margin: 0; font-family: var(--f-brand); font-weight: 900; font-style: italic; font-stretch: 105%; font-size: 15px; white-space: nowrap; }
  .fact.top dd { color: var(--label); }
  .fact.run dd { color: var(--sticker); }
  .cap { font-size: 14px; font-weight: 700; letter-spacing: 0.01em; line-height: 1.25; }
  .note { font-size: 15px; font-weight: 600; line-height: 1.35; }
  .mute { color: var(--paper-mute); }
  .kick { font-size: 14px; opacity: 0.75; }
  .brk { align-self: flex-start; background: var(--label); color: var(--case); padding: 6px 10px; font-size: 14px; }
  .ads { color: var(--sticker); }
  .ad-tv { width: 62%; display: grid; gap: 8px; margin-top: 6px; }
  .cover { display: grid; gap: 8px; }
  .who { display: grid; justify-items: start; gap: 14px; }
  .face { padding-left: 10px; display: grid; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 14px; }
  .tilt-l { transform: rotate(-2deg); }
  .tilt-r { transform: rotate(1.5deg); }
  .indent { margin-left: 22px; }
  .sticker { width: 122px; height: 122px; }
  .tilt-r.sticker { transform: rotate(8deg); }
  .s-sm { font-size: 13px; }
  .s-lg { font-size: 38px; margin: 2px 0; }
  .foot-hand { font-size: 23px; }
  .body-sm { font-size: 16px; line-height: 1.45; opacity: 0.92; }
  /* The rule opens as a note pinned to the bottom, out of the flow, so nothing on the slide moves. */
  .slide > .rulebox { position: absolute; left: 20px; right: 20px; bottom: 22px; z-index: 3; background: var(--paper); color: var(--case); padding: 12px 14px; font-size: 15px; line-height: 1.4; font-weight: 600; box-shadow: 0 10px 24px rgb(0 0 0 / 0.35); }
  @media (prefers-reduced-motion: no-preference) { .slide > .rulebox { animation: slap 0.3s var(--ease-out) both; } }
  .wide { align-self: stretch; }

  .timer { background: var(--case); color: var(--sticker); border-radius: 8px; padding: 14px 14px 12px; }
  .timer-top { color: var(--paper); opacity: 0.8; display: flex; justify-content: space-between; font-size: 14px; }
  .clock { font-size: clamp(60px, 23cqw, 96px); }

  .bars { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; height: 110px; align-items: end; flex: none; }
  .bars.months { grid-template-columns: repeat(var(--cols, 12), 1fr); gap: 4px; margin-top: 10px; height: 170px; }
  .bar-col { height: 100%; display: grid; grid-template-rows: 1fr auto; gap: 6px; text-align: center; }
  .bar-col i { align-self: end; display: block; background: var(--case); }
  .bar-col i.peak { background: var(--signal); }
  .axis { font-size: 13px; font-weight: 700; }

  .vcr { background: var(--case); color: var(--paper); border-radius: 10px; padding: 14px 16px 12px; display: grid; gap: 10px; box-shadow: 0 12px 26px rgb(0 0 0 / 0.28); }
  .vcr-top { display: flex; justify-content: space-between; font-size: 12px; opacity: 0.85; }
  .rec { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--label); margin-right: 6px; vertical-align: 1px; }
  @media (prefers-reduced-motion: no-preference) { .rec { animation: blink 1.2s steps(2) infinite; } }
  @keyframes blink { 50% { opacity: 0; } }
  .vcr-set { display: flex; align-items: baseline; gap: 14px; }
  .vcr-day { font-size: 22px; color: var(--paper); }
  .vcr-clock { font-size: clamp(44px, 15cqw, 72px); color: var(--sticker); line-height: 0.9; font-variant-numeric: tabular-nums; }
  .hours { display: grid; grid-template-columns: repeat(24, minmax(0, 1fr)); gap: 2px; align-items: end; height: 64px; border-bottom: 1px solid rgb(247 247 242 / 0.25); }
  .hours i { display: block; height: var(--h); background: rgb(247 247 242 / 0.5); border-radius: 1px 1px 0 0; }
  .hours i.pk { background: var(--sticker); }
  .hours-axis { display: flex; justify-content: space-between; font-size: 11px; opacity: 0.75; margin-top: -4px; }
  .deckline { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px; }
  .dur .unit-lg { margin: 0 0.25em 0 0.06em; }
  .dk { display: grid; gap: 2px; background: var(--case); color: var(--paper); padding: 8px 10px; border-radius: 6px; }
  .dk .osd { font-size: 11px; opacity: 0.8; }
  .dk b { font-family: var(--f-brand); font-style: italic; font-weight: 900; font-size: 24px; color: var(--sticker); font-variant-numeric: tabular-nums; }
  .dk.run b { color: var(--paper); }
  .split { display: flex; height: 44px; border-radius: 6px; overflow: hidden; box-shadow: 0 0 0 2px var(--case); }
  .split span { display: flex; align-items: center; padding: 0 12px; font-size: 14px; white-space: nowrap; }
  .split .sh { background: var(--case); color: var(--sticker); }
  .split .rest { flex: 1; background: var(--paper); color: var(--case); justify-content: flex-end; }
  .tiles { list-style: none; padding: 0; margin: 4px 0 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .tile {
    position: relative; aspect-ratio: 9 / 14; border-radius: 12px; background: var(--case); color: var(--paper);
    display: grid; justify-items: center; align-content: center; gap: 8px; padding: 10px 8px; text-align: center;
    box-shadow: 0 10px 20px rgb(0 0 0 / 0.25);
  }
  .tile:nth-child(1) { rotate: -3deg; } .tile:nth-child(3) { rotate: 3deg; }
  .tile-rank { position: absolute; top: 8px; left: 9px; font-size: 11px; color: var(--sticker); }
  .tile-name { font-size: 14px; font-weight: 800; line-height: 1.2; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
  .tile-n { font-size: 11px; color: var(--sticker); }
  @media (prefers-reduced-motion: no-preference) { .tile { animation: slap 0.45s var(--ease-out) both; animation-delay: var(--d); } }
  .vhs { position: relative; margin: 6px 4px 74px; }
  .box { position: relative; z-index: 1; background: var(--case); border-radius: 12px; padding: 9px; rotate: -1.5deg; box-shadow: 0 20px 36px rgb(0 0 0 / 0.32), inset 0 0 0 2px rgb(255 255 255 / 0.06); }
  .sleeve { background: var(--paper); color: var(--case); border-radius: 4px; padding: 10px; display: grid; gap: 8px; }
  .sl-top { display: flex; gap: 10px; align-items: center; font-size: 11px; }
  .sl-top .fmt { background: var(--case); color: var(--paper); padding: 1px 5px; }
  .cover-art {
    display: grid; place-items: center; height: min(24cqh, 190px); border-radius: 3px; overflow: hidden;
    background: repeating-conic-gradient(from 0deg at 50% 55%, var(--signal) 0 9deg, #3a46e8 9deg 18deg);
  }
  .halo { display: grid; border-radius: 50%; box-shadow: 0 0 0 6px var(--sticker), 0 10px 20px rgb(0 0 0 / 0.35); }
  .sl-title { font-size: min(clamp(28px, 9.5cqw, 42px), calc(125cqw / var(--w, 6))); line-height: 1; text-wrap: balance; overflow-wrap: anywhere; }
  .sl-specs { font-size: 11px; color: var(--paper-mute); }
  .sl-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; border-top: 1.5px dashed rgb(12 12 16 / 0.25); padding-top: 8px; font-size: 11px; }
  .barcode { width: 96px; height: 22px; background: repeating-linear-gradient(90deg, var(--case) 0 2px, transparent 2px 4px, var(--case) 4px 7px, transparent 7px 9px, var(--case) 9px 10px, transparent 10px 13px); }
  /* The tape lies in front of its box, label up, as if just taken out. */
  .tape-out { position: absolute; z-index: 3; right: -4px; bottom: -70px; width: 56%; rotate: -5deg; }
  .rented { position: absolute; z-index: 2; top: -18px; right: -8px; width: 86px; height: 86px; background: var(--label); color: var(--case); transform: rotate(12deg); box-shadow: 0 8px 16px rgb(0 0 0 / 0.3); }
  .rented b { font-size: 24px; line-height: 1; }
  .rewind { position: absolute; z-index: 2; left: -6px; bottom: -14px; background: var(--sticker); color: var(--case); font-size: 11px; padding: 5px 8px; rotate: -5deg; box-shadow: 0 4px 10px rgb(0 0 0 / 0.25); }
  @media (prefers-reduced-motion: no-preference) {
    .box { animation: slap 0.5s var(--ease-out) both; }
    .tape-out { animation: slide-out 0.7s var(--ease-out) 0.35s both; }
  }
  @keyframes slide-out { from { transform: translateY(-40%); opacity: 0; } }
  @container (max-height: 680px) { .tape-out { display: none; } .vhs { margin-bottom: 20px; } }
  .arrivals-k { font-size: 12px; margin-top: 4px; }
  .arrivals { list-style: none; padding: 0; margin: 0; display: grid; gap: 12px; }
  .arrival { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 10px; background: var(--case); color: var(--paper); border-radius: 6px; padding: 8px 12px 8px 10px; box-shadow: 0 6px 14px rgb(0 0 0 / 0.25); }
  .arrival:nth-child(2) { margin-left: 14px; }
  .new-tag { position: absolute; top: -9px; left: -6px; background: var(--label); color: var(--case); font-size: 10px; padding: 2px 6px; rotate: -6deg; }
  .ar-label { display: grid; background: var(--paper); color: var(--case); padding: 5px 9px; min-width: 0; }
  .ar-name { font-family: var(--f-hand); font-size: 21px; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ar-since { font-size: 11px; font-weight: 700; opacity: 0.7; }
  .ar-n { display: grid; justify-items: end; }
  .ar-n b { font-family: var(--f-brand); font-style: italic; font-weight: 900; font-size: 24px; color: var(--sticker); line-height: 1; }
  .ar-n .osd { font-size: 10px; opacity: 0.8; }
  @media (prefers-reduced-motion: no-preference) {
    .arrival { animation: slide-in 0.5s var(--ease-out) both; animation-delay: var(--d); }
  }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .pair-item { display: grid; gap: 6px; align-content: start; }
  .pair-item .cap { margin-top: 6px; }
  .clip { font-size: 15px; font-weight: 600; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }

  .repeat { position: relative; }
  .count { position: absolute; right: -6px; bottom: -26px; width: 96px; height: 96px; transform: rotate(9deg); }

  .shelf { list-style: none; padding: 0; display: grid; gap: 8px; }
  .spine {
    height: 58px; background: var(--case); color: var(--paper); border-radius: 3px;
    display: grid; grid-template-columns: 44px auto minmax(0, 1fr) auto; align-items: center; padding-right: 12px;
    box-shadow: 0 3px 0 rgb(0 0 0 / 0.25);
  }
  .spine.one { height: 86px; }
  .rank { height: 100%; display: grid; place-items: center; background: var(--label); color: var(--case); font-size: 24px; }
  .one .rank { background: var(--signal); color: var(--paper); font-size: 32px; }
  .name { background: var(--paper); color: var(--case); margin: 0 10px; padding: 6px 10px; font-weight: 800; font-size: 18px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .one .name { font-size: 22px; }
  .sealed .name { background: repeating-linear-gradient(-45deg, var(--paper) 0 10px, #e6e6dc 10px 20px); font-style: italic; }
  .mystery { width: 52px; height: 52px; border-radius: 50%; display: grid; place-items: center; background: var(--sticker); color: var(--case); font-family: var(--f-sticker); font-size: 26px; box-shadow: 0 0 0 3px var(--paper); }
  .plays { font-size: 18px; }
  .meter { display: grid; gap: 10px; margin-top: 6px; }
  .meter-k { font-size: 12px; color: var(--paper-mute); }
  .m-row { display: grid; grid-template-columns: 9.5em minmax(0, 1fr) 2.4em; align-items: center; gap: 10px; font-size: 15px; font-weight: 700; }
  .m-bar { height: 12px; background: rgb(247 247 242 / 0.14); border-radius: 2px; overflow: hidden; }
  .m-bar i { display: block; height: 100%; width: var(--v); background: var(--paper); }
  .m-row.lead .m-bar i { background: var(--sticker); }
  .m-row.lead { color: var(--sticker); }
  .m-val { font-family: var(--f-brand); font-style: italic; font-size: 18px; text-align: right; }
  @media (prefers-reduced-motion: no-preference) {
    .spine { animation: slide-in 0.5s var(--ease-out) both; animation-delay: var(--d); }
    .m-bar i { animation: grow 0.7s var(--ease-out) both; animation-delay: var(--d); transform-origin: left; }
    .lab, .stk { animation: slap 0.45s var(--ease-out) both; animation-delay: 0.35s; }
  }
  @keyframes slide-in { from { transform: translateX(-110%); } }
  @keyframes grow { from { transform: scaleX(0); } }
  @keyframes slap { from { opacity: 0; scale: 1.25; } }

  .name1 { overflow-wrap: anywhere; font-size: min(clamp(40px, 13cqw, 58px), calc(150cqw / var(--w, 6))); }
  .labels { display: grid; gap: 10px; }
  .kv { display: flex; align-items: center; gap: 12px; }
  .kv .title { flex: 1; min-width: 0; -webkit-line-clamp: 2; line-clamp: 2; }
  .kv-n { font-size: 22px; flex: none; }
  .title { font-family: var(--f-body); font-weight: 800; font-size: 19px; line-height: 1.25; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  .big-title { font-size: 21px; }
  .verdict { color: var(--sticker); }
  .quote { color: var(--paper); }
  .mini { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; min-width: 0; }
  .mini li { display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 15px; min-width: 0; }
  .mini span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rule { align-self: flex-start; background: none; border: 1.5px solid currentColor; border-radius: 6px; padding: 10px 14px; font-size: 15px; font-weight: 700; margin-top: 6px; min-height: 44px; }
  .actions { display: grid; gap: 10px; margin-top: 12px; }
  .actions button { min-height: 56px; border-radius: 10px; border: 0; font-size: 17px; font-weight: 800; }
  .primary { background: var(--sticker); color: var(--case); font-family: var(--f-brand); font-style: italic; font-stretch: 115%; font-size: 20px !important; }
  .secondary { background: var(--case-2); color: var(--paper); }
</style>
