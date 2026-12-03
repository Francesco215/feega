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
        <button type="button" class="primary" onclick={dismiss} data-testid="cloud-early-continue">{EARLY_NOTICE.continueLabel}</button>
        <a href={EARLY_NOTICE.downloadUrl} target="_blank" rel="noopener noreferrer" data-testid="cloud-early-download">{EARLY_NOTICE.downloadLabel}</a>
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
    padding: 16px;
    background: rgba(0, 0, 0, 0.6);
  }

  .dialog {
    max-width: 460px;
    padding: 24px;
    border-radius: 14px;
    background: #1a1a1a;
    color: #f2f2f2;
    font: 15px/1.5 system-ui, sans-serif;
  }

  h2 {
    margin: 0 0 8px;
    font-size: 20px;
    letter-spacing: -0.02em;
  }

  p {
    margin: 0 0 20px;
    color: #bdbdbd;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 12px 20px;
  }

  .primary {
    padding: 10px 16px;
    border: 0;
    border-radius: 999px;
    background: #ff5a00;
    color: #fff;
    font: inherit;
    cursor: pointer;
  }

  a {
    color: #f2f2f2;
  }
</style>
