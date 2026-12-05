<script lang="ts">
  type Insights = {
    range: { preset: string; from: string; to: string };
    countries: { country: string; installs: number; share: number }[];
    activeNow: { count: number; series: number[] };
    dailyRetention: { day: number; eligible: number; retained: number; rate: number }[];
    weeklyCohorts: { week: string; installs: number; cells: { week: number; rate: number | null }[] }[];
  };

  let { insights }: { insights: Insights | null } = $props();

  const PRESETS = [
    ['7d', '7 days'],
    ['30d', '30 days'],
    ['90d', '90 days']
  ] as const;

  const CHART_WIDTH = 640;
  const CHART_HEIGHT = 200;
  const PAD = { left: 40, right: 12, top: 12, bottom: 28 };
  const GRID_RATES = [0, 50, 100];
  const X_TICKS = [1, 7, 14, 21, 30];
  const FULL = 100;
  const HEAT_MAX_MIX = 70;
  const UNKNOWN = 'Unknown';

  const regions = new Intl.DisplayNames(['en'], { type: 'region' });

  function countryName(code: string) {
    if (code === UNKNOWN) {
      return UNKNOWN;
    }

    try {
      return regions.of(code) ?? code;
    } catch {
      return code;
    }
  }

  const plotWidth = CHART_WIDTH - PAD.left - PAD.right;
  const plotHeight = CHART_HEIGHT - PAD.top - PAD.bottom;

  const x = (day: number, last: number) => PAD.left + ((day - 1) / Math.max(last - 1, 1)) * plotWidth;
  const y = (rate: number) => PAD.top + plotHeight - (rate / FULL) * plotHeight;

  const points = $derived(
    insights?.dailyRetention
      .filter((point) => point.eligible > 0)
      .map((point) => ({ ...point, x: x(point.day, insights.dailyRetention.length), y: y(point.rate) })) ?? []
  );

  const heat = (rate: number | null) =>
    rate === null ? undefined : `background: color-mix(in srgb, var(--sx-accent) ${Math.round((rate / FULL) * HEAT_MAX_MIX)}%, transparent)`;
</script>

<nav class="range" aria-label="Date range">
  {#each PRESETS as [preset, label] (preset)}
    <a href="?range={preset}" aria-current={insights?.range.preset === preset ? 'true' : undefined}>{label}</a>
  {/each}
  <form method="get" class="custom">
    <input type="hidden" name="range" value="custom" />
    <input type="date" name="from" aria-label="From" value={insights?.range.from ?? ''} required />
    <input type="date" name="to" aria-label="To" value={insights?.range.to ?? ''} required />
    <button type="submit" aria-current={insights?.range.preset === 'custom' ? 'true' : undefined}>Apply</button>
  </form>
</nav>

{#if insights}
  <h2>Where installs are</h2>
  {#if insights.countries.length}
    <ul class="bars">
      {#each insights.countries as row (row.country)}
        <li>
          <span class="name">{countryName(row.country)}</span>
          <span class="track"><span class="fill" style="width: {row.share}%"></span></span>
          <span class="count">{row.installs}</span>
          <span class="share">{row.share}%</span>
        </li>
      {/each}
    </ul>
  {:else}
    <p class="note">No activity in this range.</p>
  {/if}
  <p class="note">Distinct installs seen in the range, by the country of their latest event.</p>

  <h2>Daily retention</h2>
  <div class="chart">
    <svg viewBox="0 0 {CHART_WIDTH} {CHART_HEIGHT}" role="img" aria-label="Share of new installs active again N days after their first day">
      {#each GRID_RATES as rate (rate)}
        <line x1={PAD.left} x2={CHART_WIDTH - PAD.right} y1={y(rate)} y2={y(rate)} class="grid" />
        <text x={PAD.left - 8} y={y(rate) + 4} class="axis" text-anchor="end">{rate}%</text>
      {/each}
      {#each X_TICKS as tick (tick)}
        <text x={x(tick, insights.dailyRetention.length)} y={CHART_HEIGHT - 8} class="axis" text-anchor="middle">D{tick}</text>
      {/each}
      {#if points.length}
        <polyline class="line" fill="none" points={points.map((point) => `${point.x},${point.y}`).join(' ')} />
        {#each points as point (point.day)}
          <circle cx={point.x} cy={point.y} r="3" class="dot"><title>D{point.day}: {point.rate}% ({point.retained} of {point.eligible})</title></circle>
        {/each}
      {/if}
    </svg>
  </div>
  <p class="note">New installs of the range seen again exactly N days after their first day. Installs too young for day N are left out.</p>

  <h2>Weekly cohorts</h2>
  <div class="scroll"><table>
    <thead><tr><th>Cohort</th><th>Installs</th><th>+1 week</th><th>+2 weeks</th><th>+3 weeks</th><th>+4 weeks</th></tr></thead>
    <tbody>
      {#each insights.weeklyCohorts as row (row.week)}
        <tr>
          <td>{row.week}</td><td>{row.installs}</td>
          {#each row.cells as cell (cell.week)}
            <td class="heat" style={heat(cell.rate)}>{cell.rate === null ? '-' : `${cell.rate}%`}</td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table></div>
  <p class="note">Share of the cohort active in the Nth week after its first week. A week shows once it is over.</p>
{:else}
  <p class="note">Couldn't load these charts.</p>
{/if}

<style>
  .range {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 28px;
  }

  .range a,
  .range button {
    padding: 8px 16px;
    border: 1px solid var(--sx-line);
    border-radius: var(--sx-pill);
    background: var(--fd-card);
    color: var(--sx-ink-2);
    font: inherit;
    font-size: 14px;
    text-decoration: none;
    cursor: pointer;
  }

  .range [aria-current='true'] {
    border-color: var(--sx-accent);
    color: var(--sx-ink);
  }

  .custom {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-left: 8px;
  }

  .custom input[type='date'] {
    padding: 7px 12px;
    border: 1px solid var(--sx-line);
    border-radius: var(--sx-radius-md);
    background: var(--fd-card);
    color: var(--sx-ink);
    font: inherit;
    font-size: 14px;
  }

  h2 {
    margin: 36px 0 14px;
    font-size: 20px;
    font-weight: var(--sx-w-body);
    letter-spacing: var(--sx-track-title);
    text-transform: lowercase;
  }

  .bars {
    margin: 0;
    padding: 20px 24px;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 12px;
    border: 1px solid var(--sx-line);
    border-radius: var(--sx-radius-xl);
    background: var(--fd-card);
    font-variant-numeric: tabular-nums;
  }

  .bars li {
    display: grid;
    grid-template-columns: minmax(90px, 160px) 1fr 48px 48px;
    align-items: center;
    gap: 14px;
    font-size: 14px;
  }

  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .track {
    height: 8px;
    border-radius: var(--sx-pill);
    background: var(--sx-line);
    overflow: hidden;
  }

  .fill {
    display: block;
    height: 100%;
    border-radius: var(--sx-pill);
    background: var(--sx-accent);
  }

  .count,
  .share {
    text-align: right;
  }

  .share {
    color: var(--sx-ink-3);
  }

  .chart {
    padding: 16px;
    border: 1px solid var(--sx-line);
    border-radius: var(--sx-radius-xl);
    background: var(--fd-card);
  }

  svg {
    display: block;
    width: 100%;
    height: auto;
  }

  .grid {
    stroke: var(--sx-line);
    stroke-width: 1;
  }

  .axis {
    fill: var(--sx-ink-3);
    font-size: 11px;
  }

  .line {
    stroke: var(--sx-accent);
    stroke-width: 2;
    stroke-linejoin: round;
  }

  .dot {
    fill: var(--sx-accent);
  }

  .scroll {
    overflow-x: auto;
    border: 1px solid var(--sx-line);
    border-radius: var(--sx-radius-xl);
    background: var(--fd-card);
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-variant-numeric: tabular-nums;
  }

  th,
  td {
    padding: 12px 20px;
    text-align: left;
    white-space: nowrap;
  }

  th {
    font-size: 13px;
    font-weight: var(--sx-w-body);
    color: var(--sx-ink-3);
  }

  td {
    border-top: 1px solid var(--sx-line);
    color: var(--sx-ink);
  }

  .note {
    margin: 12px 0 0;
    font-size: 14px;
    line-height: 1.5;
    color: var(--sx-ink-2);
  }

  @media (max-width: 767px) {
    .custom {
      margin-left: 0;
    }

    .bars {
      padding: 16px;
    }

    .bars li {
      grid-template-columns: minmax(70px, 110px) 1fr 36px 40px;
      gap: 10px;
    }

    th,
    td {
      padding: 10px 14px;
    }
  }
</style>
