<script lang="ts">
  import { Popover } from 'bits-ui';
  import ChevronDown from '@lucide/svelte/icons/chevron-down';
  import type { ComponentRow } from '../host/component-list';
  import type { ExampleProps } from './component-props.svelte';
  import { GROUP_HEADING, VariantGroup } from './params-bar';
  import PropFields from './PropFields.svelte';

  type Props = { row: ComponentRow; props: ExampleProps };

  let { row, props }: Props = $props();

  let editing = $state(false);
  let menuOpen = $state(false);

  const variants = $derived(props.variantsFor(row));
  const chosen = $derived(props.chosenOf(row));
  const custom = $derived(props.labelOf(row) === 'Custom');
  const isOn = (id: string | null) => !custom && (id ?? undefined) === chosen;
  function pick(id: string | null) {
    if (id === null) {
      props.reset(row);
    } else {
      props.choose(row, id);
    }
    menuOpen = false;
    editing = false;
  }
  const headed = (index: number) => GROUP_HEADING[variants[index].group] !== null && variants[index].group !== variants[index - 1]?.group;
</script>

<div class="params" data-testid="component-params">
  <span class="name" data-testid="params-name">{row.name}</span>
  <span class="sep">·</span>
  <Popover.Root bind:open={menuOpen} onOpenChange={(open) => !open && (editing = false)}>
    <Popover.Trigger class="chip" data-testid="variant-chip">{props.labelOf(row)}<ChevronDown size={12} /></Popover.Trigger>
    <Popover.Portal>
      <Popover.Content class="dropdown-menu params-pop" align="start" sideOffset={8}>
        {#each variants as variant, index (variant.id ?? VariantGroup.Default)}
          {#if headed(index)}<span class="heading">{GROUP_HEADING[variant.group]}</span>{/if}
          <button type="button" class="dropdown-item" class:on={isOn(variant.id)} data-testid="variant-item" data-id={variant.id ?? ''} onclick={() => pick(variant.id)}>{variant.label}</button>
        {/each}
        <button type="button" class="dropdown-item edit" class:on={editing} data-testid="edit-props" onclick={() => (editing = !editing)}>Edit props…</button>
        {#if editing}
          <div class="fields">
            <PropFields fields={props.fieldsOf(row)} onedit={(name, text, kind) => props.edit(row, name, text, kind)} />
            <button type="button" class="reset" data-testid="reset-props" onclick={() => props.reset(row)}>Reset</button>
          </div>
        {/if}
      </Popover.Content>
    </Popover.Portal>
  </Popover.Root>
</div>

<style>
  .params {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 6px;
    min-width: 0;
    font-size: var(--ui-text-sm);
  }

  .name {
    overflow: hidden;
    color: var(--ui-text);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sep {
    color: var(--ui-text-3);
  }

  :global(.chip) {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 20px;
    padding: 0 6px;
    border: 0;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-float);
    color: var(--ui-text);
    font: inherit;
    cursor: pointer;
    box-shadow: 0 0 0 1px var(--ui-divider);
  }

  :global(.chip:hover),
  :global(.chip[data-state='open']) {
    box-shadow: 0 0 0 1px var(--ui-accent);
  }

  :global(.params-pop) {
    display: flex;
    flex-direction: column;
    width: 260px;
    max-height: 70vh;
    overflow-y: auto;
  }

  .heading {
    padding: 6px 8px 2px;
    color: var(--ui-text-3);
    font-size: var(--ui-text-xs);
  }

  .dropdown-item {
    width: 100%;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  .dropdown-item:hover,
  .dropdown-item.on {
    background: var(--ui-input);
  }

  .edit {
    margin-top: 4px;
    color: var(--ui-text-2);
  }

  .fields {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 6px 8px 4px;
  }

  .reset {
    align-self: flex-start;
    border: 0;
    background: none;
    color: var(--ui-accent-text, var(--ui-accent));
    font: inherit;
    font-size: var(--ui-text-xs);
    cursor: pointer;
  }
</style>
