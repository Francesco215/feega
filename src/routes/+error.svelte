<script lang="ts">
  import { page } from '$app/state';
  import { ErrorAction, errorId, errorView } from '$lib/error-copy';

  const WALL_CELLS = Array.from({ length: 36 }, (_, i) => i);

  const status = $derived(page.status);
  const loggedIn = $derived(Boolean(page.data?.session));
  const view = $derived(errorView(status, loggedIn));
  const reference = $derived(errorId(status, page.error?.errorId));
</script>

<svelte:head>
  <title>{view.title} · Feega</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<main class="err-page">
  <div class="err-wall" aria-hidden="true">
    {#each WALL_CELLS as cell (cell)}
      <span>{status}</span>
    {/each}
  </div>

  <div class="err-card">
    <p class="err-code">{status}</p>
    <h1>{view.title}</h1>
    <p class="err-body">{view.body}</p>
    <div class="err-acts">
      {#each view.actions as button, index (button.label)}
        {#if button.action === ErrorAction.Retry}
          <button class="btn" class:btn-primary={index === 0} onclick={() => location.reload()}>{button.label}</button>
        {:else}
          <a class="btn" class:btn-primary={index === 0} href={button.href}>{button.label}</a>
        {/if}
      {/each}
    </div>
    {#if reference}
      <p class="err-ref">ref {reference}</p>
    {/if}
  </div>
</main>

<style>
  .err-page {
    position: relative;
    min-height: 100dvh;
    display: grid;
    place-items: center;
    overflow: hidden;
    padding: 40px 16px;
    background: var(--ui-panel);
    color: var(--ui-text);
    font-family: var(--sans);
  }
  .err-wall {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: repeat(6, auto);
    grid-auto-rows: 1fr;
    justify-content: space-between;
    align-content: space-between;
    padding: var(--ui-space-4);
    font-size: 44px;
    line-height: 0.9;
    letter-spacing: -0.04em;
    color: var(--ui-text-tertiary);
    opacity: 0.4;
    pointer-events: none;
    user-select: none;
    mask-image: radial-gradient(ellipse at center, transparent 30%, #000 85%);
  }
  .err-wall span {
    align-self: center;
  }
  .err-card {
    position: relative;
    width: 100%;
    max-width: 560px;
    text-align: center;
  }
  .err-code {
    margin-bottom: var(--ui-space-3);
    font-family: var(--ui-mono);
    font-size: var(--ui-type-caption);
    letter-spacing: 0.08em;
    color: var(--ui-text-tertiary);
  }
  h1 {
    font-size: var(--ui-mega);
    font-weight: var(--ui-mega-weight);
    line-height: var(--ui-mega-leading);
    letter-spacing: var(--ui-mega-tracking);
    text-transform: lowercase;
    text-wrap: balance;
  }
  .err-body {
    margin: var(--ui-space-4) auto 0;
    max-width: 36ch;
    font-size: var(--ui-type-body);
    line-height: var(--ui-leading);
    color: var(--ui-text-secondary);
    text-wrap: pretty;
  }
  .err-acts {
    margin-top: var(--ui-space-6);
    display: flex;
    flex-wrap: wrap;
    gap: var(--ui-space-2);
    justify-content: center;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    height: var(--ui-row-lg);
    padding: 0 var(--ui-space-3);
    border: 0;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-input);
    color: var(--ui-text);
    font: inherit;
    font-size: var(--ui-type-body);
    font-weight: var(--ui-weight-medium);
    text-decoration: none;
    cursor: pointer;
    transition: background var(--ui-dur-fast) var(--ui-ease);
  }
  .btn:hover {
    background: var(--ui-input-hover);
  }
  .btn:focus-visible {
    outline: none;
    box-shadow: var(--ui-ring);
  }
  .btn-primary,
  .btn-primary:hover {
    background: var(--ui-accent-solid);
    color: var(--ui-on-accent);
  }
  .err-ref {
    margin-top: var(--ui-space-6);
    font-family: var(--ui-mono);
    font-size: var(--ui-type-caption);
    letter-spacing: 0.04em;
    color: var(--ui-text-tertiary);
  }
  @media (max-width: 1199px) {
    .err-wall {
      font-size: 28px;
    }
  }
  @media (max-width: 480px) {
    .err-wall {
      grid-template-columns: repeat(3, auto);
    }
    .err-acts .btn {
      flex: 1 1 100%;
      justify-content: center;
    }
  }
  @media (pointer: coarse) {
    .btn {
      height: 44px;
    }
  }
</style>
