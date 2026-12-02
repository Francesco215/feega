<script lang="ts">
  import { MotionOp, TimingField } from '@feega/live-edit/motion-edit';
  import { UseKind } from '@feega/live-edit/motion-model';
  import { offsetHead } from '@feega/live-edit/motion-css';
  import { driver, motion, selectedTrack } from './motion-state.svelte';
  import EasingEditor from './EasingEditor.svelte';
  import { SEGMENT_PROP, segmentsOf } from './motion-curves';

  const TIME_STEP_MS = 50;

  const track = $derived(selectedTrack());
  const stops = $derived(track?.rule?.stops ?? []);
  const writable = $derived(Boolean(track?.use) && !track?.rule?.builtin);
  const segment = $derived(track && track.kind === 'animation' && motion.stop !== null ? (segmentsOf(track).find((s) => s.from === motion.stop) ?? null) : null);
  let adding = $state({ prop: '', value: '' });

  const timing = (field: TimingField, value: string) => track?.use && driver.edit({ op: MotionOp.Timing, use: track.use, field, value });

  const keyframe = (offset: number, prop: string, value: string) => track?.rule && driver.edit({ op: MotionOp.Keyframe, name: track.rule.name, file: track.rule.file, offset, prop, value: value.trim() });

  function addProp(offset: number) {
    if (!adding.prop.trim() || !adding.value.trim()) {
      return;
    }
    keyframe(offset, adding.prop.trim(), adding.value);
    adding = { prop: '', value: '' };
  }

  const commit = (event: Event, then: (value: string) => void) => then((event.currentTarget as HTMLInputElement).value);
</script>

<div class="motion-bar" data-testid="motion-bar">
  {#if !track}
    <p class="hint">Select a track in the timeline.</p>
  {:else}
    <h3 data-testid="motion-title">{track.label}</h3>
    {#if !track.use}<p class="hint">Feega could not find this animation in the source, so it is read only.</p>{/if}

    <section>
      <h4>Timing</h4>
      <label>Duration
        <input type="number" min="0" step={TIME_STEP_MS} disabled={!track.use} value={track.duration} data-testid="motion-duration" onchange={(e) => commit(e, (v) => timing(TimingField.Duration, `${v}ms`))} />
        <span class="unit">ms</span>
      </label>
      <label>Delay
        <input type="number" min="0" step={TIME_STEP_MS} disabled={!track.use} value={track.delay} data-testid="motion-delay" onchange={(e) => commit(e, (v) => timing(TimingField.Delay, `${v}ms`))} />
        <span class="unit">ms</span>
      </label>

      {#if track.use?.kind === UseKind.Tailwind && track.use.animation}<p class="hint">Written as an arbitrary <code>animate-[…]</code> class.</p>{/if}
    </section>

    <section>
      <h4>Curve</h4>
      <EasingEditor label="Whole curve" value={track.easing} onpreview={(easing) => driver.ease(track.id, null, easing)} oncommit={(easing) => timing(TimingField.Easing, easing)} />
    </section>

    {#if segment}
      <section data-testid="motion-segment">
        <h4>Segment {offsetHead(segment.from)} to {offsetHead(segment.to)}</h4>
        {#if writable}
          <EasingEditor label="Segment curve" value={segment.easing} onpreview={(easing) => driver.ease(track.id, segment.from, easing)} oncommit={(easing) => keyframe(segment.from, SEGMENT_PROP, easing)} />
          {#if segment.own}<button type="button" class="reset" data-testid="segment-reset" onclick={() => keyframe(segment.from, SEGMENT_PROP, '')}>Use the whole curve</button>{/if}
        {:else}
          <p class="hint">Read only.</p>
        {/if}
      </section>
    {/if}

    {#if track.kind === 'animation'}
      <section>
        <h4>Keyframes</h4>
        {#if !track.rule}
          <p class="hint">No @keyframes rule found for {track.name}.</p>
        {:else if track.rule.builtin}
          <p class="hint">{track.rule.name} is built into Tailwind. Define it in your theme to edit its keyframes.</p>
        {/if}
        {#each stops as stop (stop.offset)}
          <div class="stop" class:on={motion.stop === stop.offset} data-testid="motion-stop-editor">
            <button type="button" class="head" onclick={() => (motion.stop = stop.offset)}>{offsetHead(stop.offset)}</button>
            {#each Object.entries(stop.decls) as [prop, value] (prop)}
              <label class="prop">{prop}
                <input type="text" {value} disabled={!writable} data-testid="motion-value" data-prop={prop} onchange={(e) => commit(e, (v) => keyframe(stop.offset, prop, v))} />
              </label>
            {/each}
            {#if writable && motion.stop === stop.offset}
              <div class="add">
                <input type="text" placeholder="property" bind:value={adding.prop} />
                <input type="text" placeholder="value" bind:value={adding.value} onkeydown={(e) => e.key === 'Enter' && addProp(stop.offset)} />
              </div>
            {/if}
          </div>
        {/each}
      </section>
    {/if}
  {/if}
</div>

<style>
  .motion-bar {
    padding: 8px 12px;
    color: var(--ui-text);
    font-size: var(--ui-text-sm);
  }

  h3 {
    margin: 0 0 8px;
    font-size: var(--ui-text-sm);
  }

  h4 {
    margin: 12px 0 6px;
    color: var(--ui-text-3);
    font-size: var(--ui-text-xs);
    font-weight: 600;
    text-transform: uppercase;
  }

  .hint {
    margin: 4px 0;
    color: var(--ui-text-3);
  }

  label {
    display: grid;
    grid-template-columns: 72px minmax(0, 1fr) auto;
    align-items: center;
    gap: 6px;
    margin-bottom: 4px;
    color: var(--ui-text-2);
  }

  input,
  select {
    min-width: 0;
    height: 24px;
    padding: 0 6px;
    border: 0;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-input);
    color: var(--ui-text);
    font: inherit;
  }

  .unit {
    color: var(--ui-text-3);
  }

  .stop {
    margin-bottom: 8px;
    padding: 6px;
    border-radius: var(--ui-radius-sm);
    background: color-mix(in srgb, var(--ui-text) 4%, transparent);
  }

  .stop.on {
    box-shadow: inset 0 0 0 1px var(--ui-focus, #0078d4);
  }

  .head {
    padding: 0;
    border: 0;
    background: none;
    color: var(--ui-text);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
  }

  .prop {
    grid-template-columns: 96px minmax(0, 1fr);
    margin: 4px 0 0;
  }

  .reset {
    margin-top: 6px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ui-text-2);
    font: inherit;
    text-decoration: underline;
    cursor: pointer;
  }

  .add {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr);
    gap: 6px;
    margin-top: 6px;
  }
</style>
