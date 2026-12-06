<script lang="ts">
  import { onMount } from 'svelte';
  import { Action, viewOf } from '$lib/cloud/client/sandbox-view';

  let { data } = $props();

  type Status = { state: string | null; sid: string | null; warnInMs: number | null };

  const POLL_MS = 4000;
  const post = (path: string) => fetch(`/api/cloud/sandbox/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ project: data.project }) });

  let status = $state<Status>({ state: null, sid: null, warnInMs: null });
  let refusal = $state<string | null>(null);
  let busy = $state(false);

  const view = $derived(viewOf({ state: status.state, warnInMs: status.warnInMs, member: data.member }));

  async function poll() {
    const response = await fetch(`/api/cloud/sandbox/status?project=${data.project}`);
    if (response.ok) {
      status = await response.json();
    }
  }

  async function open() {
    busy = true;
    const response = await post('open');
    const opened = await response.json().catch(() => ({}));
    refusal = opened.outcome === 'refused' ? opened.why : response.ok ? null : 'unavailable';
    busy = false;
    await poll();
  }

  async function act(action: Action) {
    if (action === Action.Stay) {
      await post('stay');
    }
    if (action === Action.Wake || action === Action.Retry) {
      await open();
    }
    await poll();
  }

  onMount(() => {
    void poll().then(async () => {
      if ((status.state === null || status.state === 'stopped') && data.member) {
        await open();
      }
    });
    const timer = setInterval(poll, POLL_MS);

    return () => clearInterval(timer);
  });
</script>

<svelte:head><title>{data.name} - Feega</title></svelte:head>

<main class="sandbox" data-testid="sandbox-page" data-phase={view.phase}>
  <h1>{data.name}</h1>
  {#if refusal}
    <p class="message" data-testid="sandbox-refusal">Not available right now ({refusal.replace('_', ' ')}).</p>
  {:else}
    <p class="message" data-testid="sandbox-message">{view.message}</p>
  {/if}

  {#if view.action === Action.OpenEditor && status.sid}
    <a class="primary" href="/s/{status.sid}" data-testid="sandbox-open">Open editor</a>
  {:else if view.action === Action.Stay}
    <button class="primary" disabled={busy} onclick={() => act(Action.Stay)} data-testid="sandbox-stay">Stay</button>
  {:else if view.action === Action.Wake || view.action === Action.Retry}
    <button class="primary" disabled={busy} onclick={() => act(view.action)} data-testid="sandbox-wake">{view.action === Action.Wake ? 'Wake' : 'Retry'}</button>
  {/if}
</main>

<style>
  .sandbox {
    max-width: 480px;
    margin: 0 auto;
    padding: 64px 16px;
    display: grid;
    gap: 16px;
  }
  h1 {
    font-size: 24px;
    margin: 0;
  }
  .message {
    margin: 0;
    opacity: 0.8;
  }
  .primary {
    justify-self: start;
    padding: 10px 18px;
    border-radius: 8px;
    border: 0;
    background: #111;
    color: #fff;
    font: inherit;
    text-decoration: none;
    cursor: pointer;
  }
  .primary:disabled {
    opacity: 0.5;
  }
  .sandbox[data-phase='warning'] .message {
    color: #b45309;
    opacity: 1;
  }
  @media (prefers-color-scheme: dark) {
    .primary {
      background: #fff;
      color: #111;
    }
  }
</style>
