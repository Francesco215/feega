<script lang="ts">
  type Point = { day: string; value: number; total?: number; partial?: boolean; note?: string };

  type Props = { points: Point[]; label: string; format?: (value: number) => string; valueName?: string; totalName?: string };

  let { points, label, format = String, valueName = 'Per day', totalName = 'Cumulative' }: Props = $props();

  const WIDTH = 640;
  const HEIGHT = 200;
  const PAD = { left: 44, right: 44, top: 12, bottom: 28 };
  const GRID_LINES = 3;
  const BAR_GAP = 0.25;
  const MAX_X_LABELS = 6;
  const MIN_NOTE_SLOT = 34;

  const plotWidth = WIDTH - PAD.left - PAD.right;
  const plotHeight = HEIGHT - PAD.top - PAD.bottom;

  const hasTotal = $derived(points.some((point) => point.total !== undefined));
  const maxValue = $derived(Math.max(1, ...points.map((point) => point.value)));
  const maxTotal = $derived(Math.max(1, ...points.map((point) => point.total ?? 0)));
  const slot = $derived(plotWidth / Math.max(points.length, 1));
  const yOf = (value: number, max: number) => PAD.top + plotHeight - (value / max) * plotHeight;
  const xOf = (index: number) => PAD.left + index * slot + slot / 2;
  const step = $derived(Math.max(1, Math.ceil(points.length / MAX_X_LABELS)));
  const grid = Array.from({ length: GRID_LINES + 1 }, (_, index) => index / GRID_LINES);
  const linePoints = $derived(points.map((point, index) => `${xOf(index)},${yOf(point.total ?? 0, maxTotal)}`).join(' '));
</script>

<div class="chart">
  <svg viewBox="0 0 {WIDTH} {HEIGHT}" role="img" aria-label={label}>
    {#each grid as fraction (fraction)}
      <line x1={PAD.left} x2={WIDTH - PAD.right} y1={yOf(fraction * maxValue, maxValue)} y2={yOf(fraction * maxValue, maxValue)} class="grid" />
      <text x={PAD.left - 8} y={yOf(fraction * maxValue, maxValue) + 4} class="axis" text-anchor="end">{format(Math.round(fraction * maxValue))}</text>
      {#if hasTotal}
        <text x={WIDTH - PAD.right + 8} y={yOf(fraction * maxTotal, maxTotal) + 4} class="axis">{format(Math.round(fraction * maxTotal))}</text>
      {/if}
    {/each}
    {#each points as point, index (point.day)}
      <rect class={point.partial ? 'bar partial' : 'bar'} x={PAD.left + index * slot + (slot * BAR_GAP) / 2} y={yOf(point.value, maxValue)} width={slot * (1 - BAR_GAP)} height={PAD.top + plotHeight - yOf(point.value, maxValue)} rx="2">
        <title>{point.day}: {format(point.value)}{point.total === undefined ? '' : `, total ${format(point.total)}`}{point.partial ? ', week in progress' : ''}{point.note ? `, ${point.note}` : ''}</title>
      </rect>
      {#if point.note && slot >= MIN_NOTE_SLOT}
        <text x={xOf(index)} y={yOf(point.value, maxValue) - 5} class="bar-note" text-anchor="middle">{point.note}</text>
      {/if}
      {#if index % step === 0}
        <text x={xOf(index)} y={HEIGHT - 8} class="axis" text-anchor="middle">{point.day.slice(5)}</text>
      {/if}
    {/each}
    {#if hasTotal && points.length}
      <polyline class="line" fill="none" points={linePoints} />
    {/if}
  </svg>
  <p class="legend">
    <span>{valueName}</span>
    {#if hasTotal}<span>{totalName}</span>{/if}
  </p>
</div>
