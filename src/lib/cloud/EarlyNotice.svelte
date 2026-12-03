<script lang="ts">
  import { onMount } from 'svelte';
  import { EARLY_NOTICE, markNoticeSeen, noticeSeen } from './early-notice';

  let shown = $state(false);

  function storage(): Storage | null {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }

  onMount(() => {
    shown = !noticeSeen(storage());
  });

  function dismiss() {
    markNoticeSeen(storage());
    shown = false;
  }
</script>

{#if shown}
  <div class="backdrop">
    <div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="early-title" aria-describedby="early-body" data-testid="cloud-early-notice">
      <h2 id="early-title">{EARLY_NOTICE.title}</h2>
      <p id="early-body">{EARLY_NOTICE.body}</p>
      <div class="actions">
        <button type="button" class="fd-pill primary" onclick={dismiss} data-testid="cloud-early-continue">{EARLY_NOTICE.continueLabel}</button>
        <a class="fd-pill" href={EARLY_NOTICE.downloadUrl} target="_blank" rel="noopener noreferrer" data-testid="cloud-early-download">{EARLY_NOTICE.downloadLabel}</a>
      </div>
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: grid;
    place-items: center;
    padding: var(--sx-s4);
    background: rgb(0 0 0 / 0.7);
  }

  .dialog {
    max-width: 520px;
    padding: var(--sx-s6);
    border: 1px solid var(--sx-line);
    border-radius: var(--sx-radius-xl);
    background: var(--fd-card);
    color: #fff;
  }

  h2 {
    margin: 0 0 var(--sx-s3);
    font-size: 26px;
    font-weight: var(--sx-w-body);
    letter-spacing: var(--sx-track-title);
    line-height: 1.1;
  }

  p {
    margin: 0 0 var(--sx-s5);
    line-height: 1.5;
    color: var(--sx-ink-2);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--sx-s3);
  }
</style>
