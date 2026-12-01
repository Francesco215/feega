<script lang="ts">
  import { Popover } from 'bits-ui';
  import Copy from '@lucide/svelte/icons/copy';
  import Link from '@lucide/svelte/icons/link';
  import { ToView, type ViewMessage } from '../messages';
  import { LinkState, linkViewOf } from './review-link-view';

  let { answer, onask }: { answer: Extract<ViewMessage, { kind: ToView.ReviewLink }> | null; onask: () => void } = $props();

  const view = $derived(linkViewOf(answer));

  const copy = (text: string) => navigator.clipboard?.writeText(text);
</script>

<Popover.Root onOpenChange={(open) => open && onask()}>
  <Popover.Trigger class="review-trigger" aria-label="Share review link" title="Share review link" data-testid="review-link">
    <Link size={14} />
  </Popover.Trigger>
  <Popover.Portal>
    <Popover.Content class="review-popover" align="end" sideOffset={8} data-testid="review-popover">
      <h3>Review link</h3>
      {#if view.state === LinkState.Loading}
        <p class="note">Making the link…</p>
      {:else if view.state === LinkState.Failed}
        <p class="error">{view.error}</p>
      {:else}
        <p class="note">Opens this {view.mode} in Feega Cloud on any device, after GitHub sign-in.</p>
        <div class="row">
          <code data-testid="review-url">{view.url}</code>
          <button type="button" class="copy" aria-label="Copy link" title="Copy link" onclick={() => copy(view.url)}><Copy size={13} /></button>
        </div>
        {#if view.warning}
          <p class="warning" data-testid="review-warning">{view.warning}</p>
          <div class="row">
            <code>{view.push}</code>
            <button type="button" class="copy" aria-label="Copy command" title="Copy command" onclick={() => copy(view.push)}><Copy size={13} /></button>
          </div>
        {/if}
      {/if}
    </Popover.Content>
  </Popover.Portal>
</Popover.Root>

<style>
  :global(.review-trigger) {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    flex: none;
    border: 0;
    border-radius: var(--ui-radius-sm);
    background: none;
    color: var(--ui-text-2);
    cursor: pointer;
  }

  :global(.review-trigger:hover),
  :global(.review-trigger[data-state='open']) {
    background: var(--ui-input);
    color: var(--ui-text);
  }

  :global(.review-popover) {
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 320px;
    padding: 12px;
    border-radius: var(--ui-radius-lg);
    background: var(--ui-panel);
    box-shadow: 0 0 0 1px var(--ui-divider), 0 12px 32px rgb(0 0 0 / 0.28);
    color: var(--ui-text);
    font-size: var(--ui-text-sm);
  }

  h3 {
    margin: 0;
    font-size: var(--ui-text-sm);
    font-weight: 600;
  }

  p {
    margin: 0;
  }

  .note {
    color: var(--ui-text-2);
  }

  .warning {
    color: #ff9f0a;
  }

  .error {
    color: #ff453a;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 6px 8px;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-input);
  }

  code {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: var(--ui-text-xs);
  }

  .copy {
    display: grid;
    place-items: center;
    padding: 2px;
    border: 0;
    background: none;
    color: var(--ui-text-2);
    cursor: pointer;
  }
</style>
