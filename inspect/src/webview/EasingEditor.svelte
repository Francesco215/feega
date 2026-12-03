<script lang="ts">
  import { EASING_PRESETS, EasingKind, bezierOf, keywordEasing, parseEasing, sampleEasing, serializeEasing, withBezier, type Bezier, type Easing } from '@feega/live-edit/motion-easing';

  type Props = { value: string; label: string; onpreview: (easing: string) => void; oncommit: (easing: string) => void };

  let { value, label, onpreview, oncommit }: Props = $props();

  const SIZE = 180;
  const PAD = 24;
  const PLOT = SIZE - PAD * 2;
  const Y_MIN = -0.5;
  const Y_SPAN = 2;
  const SAMPLES = 48;
  const HANDLE_R = 6;
  const NUDGE = 0.01;
  const DEFAULT_STEPS = 4;

  let draft = $state<Bezier | null>(null);
  let active = $state<1 | 2 | null>(null);
  let svg: SVGSVGElement;

  const parsed = $derived<Easing>(parseEasing(value) ?? keywordEasing('ease'));
  const bezier = $derived(draft ?? bezierOf(parsed));
  const shown = $derived<Easing>(draft ? withBezier(draft) : parsed);
  const text = $derived(serializeEasing(shown));
  const xOf = (x: number) => PAD + x * PLOT;
  const yOf = (y: number) => PAD + PLOT * (1 - (y - Y_MIN) / Y_SPAN);
  const path = $derived(Array.from({ length: SAMPLES + 1 }, (_, i) => `${i === 0 ? 'M' : 'L'}${xOf(i / SAMPLES).toFixed(1)},${yOf(sampleEasing(shown, i / SAMPLES)).toFixed(1)}`).join(' '));
  const steps = $derived(parsed.kind === EasingKind.Steps ? parsed : null);

  function pointFrom(event: PointerEvent): { x: number; y: number } {
    const rect = svg.getBoundingClientRect();
    const px = ((event.clientX - rect.left) / rect.width) * SIZE;
    const py = ((event.clientY - rect.top) / rect.height) * SIZE;

    return { x: Math.min(1, Math.max(0, (px - PAD) / PLOT)), y: Math.round((((1 - (py - PAD) / PLOT) * Y_SPAN + Y_MIN)) * 100) / 100 };
  }

  function grab(event: PointerEvent, which: 1 | 2) {
    svg.setPointerCapture(event.pointerId);
    active = which;
    draft = { ...(bezierOf(parsed) ?? { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 }) };
  }

  function drag(event: PointerEvent) {
    if (!active || !draft) {
      return;
    }
    const { x, y } = pointFrom(event);
    draft = active === 1 ? { ...draft, x1: Math.round(x * 100) / 100, y1: y } : { ...draft, x2: Math.round(x * 100) / 100, y2: y };
    onpreview(serializeEasing(withBezier(draft)));
  }

  function release() {
    if (!active || !draft) {
      return;
    }
    const done = serializeEasing(withBezier(draft));
    active = null;
    draft = null;
    oncommit(done);
  }

  function field(key: keyof Bezier, raw: string) {
    const current = bezierOf(parsed) ?? { x1: 0.25, y1: 0.1, x2: 0.25, y2: 1 };
    const next = withBezier({ ...current, [key]: Number(raw) });
    oncommit(serializeEasing(next));
  }

  function setSteps(count: string) {
    const n = Math.max(1, Math.round(Number(count)) || DEFAULT_STEPS);
    oncommit(serializeEasing({ kind: EasingKind.Steps, count: n, jump: steps?.jump ?? 'jump-end' }));
  }

  const keys: (keyof Bezier)[] = ['x1', 'y1', 'x2', 'y2'];
</script>

<div class="easing" data-testid="easing-editor" aria-label={label}>
  <div class="presets">
    {#each EASING_PRESETS as preset (preset.id)}
      <button type="button" data-preset={preset.id} class:on={serializeEasing(preset.easing) === serializeEasing(parsed)} onclick={() => oncommit(serializeEasing(preset.easing))}>{preset.label}</button>
    {/each}
  </div>

  <svg bind:this={svg} width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="presentation" data-testid="easing-graph" onpointermove={drag} onpointerup={release}>
    <rect x={PAD} y={yOf(1)} width={PLOT} height={yOf(0) - yOf(1)} class="unit" />
    <line x1={xOf(0)} y1={yOf(0)} x2={xOf(1)} y2={yOf(1)} class="diagonal" />
    {#if bezier && !steps && shown.kind !== EasingKind.Linear}
      <line x1={xOf(0)} y1={yOf(0)} x2={xOf(bezier.x1)} y2={yOf(bezier.y1)} class="arm" />
      <line x1={xOf(1)} y1={yOf(1)} x2={xOf(bezier.x2)} y2={yOf(bezier.y2)} class="arm" />
    {/if}
    <path d={path} class="curve" data-testid="easing-curve" />
    {#if bezier && !steps && shown.kind !== EasingKind.Linear}
      <circle cx={xOf(bezier.x1)} cy={yOf(bezier.y1)} r={HANDLE_R} class="handle" class:on={active === 1} data-testid="easing-handle-1" role="presentation" onpointerdown={(e) => grab(e, 1)} />
      <circle cx={xOf(bezier.x2)} cy={yOf(bezier.y2)} r={HANDLE_R} class="handle" class:on={active === 2} data-testid="easing-handle-2" role="presentation" onpointerdown={(e) => grab(e, 2)} />
    {/if}
  </svg>

  {#if steps}
    <label class="row">Steps <input type="number" min="1" step="1" value={steps.count} data-testid="easing-steps" onchange={(e) => setSteps(e.currentTarget.value)} /></label>
  {:else if bezier}
    <div class="numbers">
      {#each keys as key (key)}
        <label>{key}<input type="number" step={NUDGE} value={bezier[key]} data-testid={`easing-${key}`} onchange={(e) => field(key, e.currentTarget.value)} /></label>
      {/each}
    </div>
  {/if}

  <code class="text" data-testid="easing-text">{text}</code>

  <div class="preview" aria-hidden="true"><span class="dot" style:animation-timing-function={text}></span></div>
</div>

<style>
  .easing {
    display: grid;
    gap: 8px;
  }

  .presets {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .presets button {
    padding: 2px 6px;
    border: 0;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-input);
    color: var(--ui-text-2);
    font: inherit;
    font-size: var(--ui-text-xs);
    cursor: pointer;
  }

  .presets button.on {
    background: var(--ui-focus, #0078d4);
    color: white;
  }

  svg {
    justify-self: center;
    touch-action: none;
    border-radius: var(--ui-radius-sm);
    background: color-mix(in srgb, var(--ui-text) 4%, transparent);
  }

  .unit {
    fill: none;
    stroke: var(--ui-divider);
  }

  .diagonal {
    stroke: var(--ui-divider);
    stroke-dasharray: 3 3;
  }

  .arm {
    stroke: var(--ui-text-3);
  }

  .curve {
    fill: none;
    stroke: #ffb020;
    stroke-width: 2;
  }

  .handle {
    fill: var(--ui-text);
    stroke: var(--ui-panel);
    stroke-width: 2;
    cursor: grab;
  }

  .handle.on {
    fill: #ffb020;
  }

  .numbers {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 4px;
  }

  label {
    display: grid;
    gap: 2px;
    color: var(--ui-text-3);
    font-size: var(--ui-text-xs);
  }

  .row {
    grid-template-columns: 48px minmax(0, 1fr);
    align-items: center;
  }

  input {
    min-width: 0;
    height: 24px;
    padding: 0 4px;
    border: 0;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-input);
    color: var(--ui-text);
    font: inherit;
  }

  .text {
    color: var(--ui-text-2);
    font-size: var(--ui-text-xs);
    overflow-wrap: anywhere;
  }

  .preview {
    position: relative;
    height: 12px;
    border-radius: 6px;
    background: color-mix(in srgb, var(--ui-text) 8%, transparent);
  }

  .dot {
    position: absolute;
    top: 1px;
    left: 0;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #ffb020;
    animation: travel 1.6s infinite;
  }

  @keyframes travel {
    from {
      left: 0;
    }

    to {
      left: calc(100% - 10px);
    }
  }
</style>
