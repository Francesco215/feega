<script lang="ts">
  import { Popover } from 'bits-ui';
  import Copy from '@lucide/svelte/icons/copy';
  import Link from '@lucide/svelte/icons/link';
  import { ToView, type ViewMessage } from '../messages';
  import { LinkState, linkViewOf, PreviewAsk, PreviewState, previewViewOf } from './review-link-view';

  type Props = {
    answer: Extract<ViewMessage, { kind: ToView.ReviewLink }> | null;
    onask: () => void;
    cloud: boolean;
    preview: Extract<ViewMessage, { kind: ToView.ClientPreview }> | null;
    onpreview: (days: number) => void;
    onrevoke: (id: string) => void;
  };

  let { answer, onask, cloud, preview, onpreview, onrevoke }: Props = $props();

  const PREVIEW_DAYS = [1, 7, 30];
  const DEFAULT_DAYS = 7;

  let days = $state(DEFAULT_DAYS);
  let ask = $state(PreviewAsk.Idle);

  const view = $derived(linkViewOf(answer));
  const shown = $derived(previewViewOf(preview, ask));

  function publish() {
    ask = PreviewAsk.Asked;
    onpreview(days);
  }

  function revoke(id: string) {
    ask = PreviewAsk.Idle;
    onrevoke(id);
  }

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
      {#if cloud}
        <h3 class="part">Client preview</h3>
        <p class="note">The built app only, view only, no sign-in. No source code.</p>
        {#if shown.state === PreviewState.Building}
          <p class="note" data-testid="client-preview-building">Building the app…</p>
        {:else if shown.state === PreviewState.Ready}
          <div class="row">
            <code data-testid="client-preview-url">{shown.url}</code>
            <button type="button" class="copy" aria-label="Copy link" title="Copy link" onclick={() => copy(shown.url)}><Copy size={13} /></button>
          </div>
          <p class="note">Until {shown.until}. <button type="button" class="text" onclick={() => revoke(shown.id)}>Revoke</button></p>
        {:else}
          {#if shown.state === PreviewState.Failed}
            <p class="error" data-testid="client-preview-error">{shown.error}</p>
          {/if}
          <div class="actions">
            <select bind:value={days} aria-label="Link lasts">
              {#each PREVIEW_DAYS as d (d)}
                <option value={d}>{d === 1 ? '1 day' : `${d} days`}</option>
              {/each}
            </select>
            <button type="button" class="publish" data-testid="client-preview" onclick={publish}>Make client link</button>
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

  .part {
    margin-top: 6px;
  }

  .actions {
    display: flex;
    gap: 6px;
  }

  select,
  .publish {
    padding: 4px 8px;
    border: 0;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-input);
    color: var(--ui-text);
    font: inherit;
  }

  .publish {
    flex: 1;
    cursor: pointer;
  }

  .text {
    padding: 0;
    border: 0;
    background: none;
    color: var(--ui-text);
    font: inherit;
    text-decoration: underline;
    cursor: pointer;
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
