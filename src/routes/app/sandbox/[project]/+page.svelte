<script lang="ts">
  import { onMount } from 'svelte';
  import { Action, Phase, backoffMs, elapsedOf, problemOf, viewOf, type Reply, type View } from '$lib/cloud/client/sandbox-view';

  let { data } = $props();

  type Status = { state: string | null; sid: string | null; warnInMs: number | null };

  const POLL_MS = 4000;
  const TICK_MS = 1000;
  const MS_PER_SECOND = 1000;
  const post = (path: string) => fetch(`/api/cloud/sandbox/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ project: data.project }) });

  async function replyOf(response: Response): Promise<Reply> {
    const body = await response.json().catch(() => ({}));

    return { status: response.status, body: body && typeof body === 'object' ? body : {} };
  }

  let status = $state<Status>({ state: null, sid: null, warnInMs: null });
  let problem = $state<View | null>(null);
  let opening = $state(false);
  let failures = $state(0);
  let retryAt = $state(0);
  let now = $state(Date.now());
  let openingSince = $state<number | null>(null);

  const view = $derived(problem && !opening ? problem : viewOf({ state: status.state, warnInMs: status.warnInMs, member: data.member, opening }));
  const waitMs = $derived(Math.max(0, retryAt - now));
  const elapsed = $derived(openingSince === null ? null : elapsedOf(now - openingSince));

  $effect(() => {
    if (view.phase === Phase.Opening && openingSince === null) {
      openingSince = Date.now();
    }
    if (view.phase !== Phase.Opening && openingSince !== null) {
      openingSince = null;
    }
  });

  async function poll() {
    const response = await fetch(`/api/cloud/sandbox/status?project=${data.project}`).catch(() => null);
    if (!response) {
      return;
    }
    if (response.ok) {
      status = await response.json();
      return;
    }

    const found = problemOf(await replyOf(response), data.project);
    if (found && found.action !== Action.Retry) {
      problem = found;
    }
  }

  async function open() {
    opening = true;
    problem = null;
    const response = await post('open').catch(() => null);
    const reply = response ? await replyOf(response) : null;
    const found = problemOf(reply, data.project);
    problem = found;
    if (found?.action === Action.Retry) {
      retryAt = Date.now() + backoffMs(failures);
      failures += 1;
    }
    if (!found && reply) {
      failures = 0;
      const { state, sid } = reply.body as { state?: string | null; sid?: string | null };
      status = { ...status, state: state ?? status.state, sid: sid ?? status.sid };
    }
    opening = false;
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
      if (!problem && (status.state === null || status.state === 'stopped') && data.member) {
        await open();
      }
    });
    const timer = setInterval(poll, POLL_MS);
    const ticker = setInterval(() => (now = Date.now()), TICK_MS);

    return () => {
      clearInterval(timer);
      clearInterval(ticker);
    };
  });
</script>

<svelte:head><title>{data.name} - Feega</title></svelte:head>

<main class="sandbox" data-testid="sandbox-page" data-phase={view.phase}>
  <h1>{data.name}</h1>
  <p class="message" data-testid="sandbox-message" role={view.phase === Phase.Opening ? 'status' : 'alert'}>{view.message}</p>

  {#if view.phase === Phase.Opening}
    <div class="progress" aria-hidden="true"><span></span></div>
    {#if elapsed}
      <p class="meta" data-testid="sandbox-elapsed">{elapsed}</p>
    {/if}
  {/if}

  {#if view.errorId}
    <p class="meta" data-testid="sandbox-error-id">Error ID {view.errorId}</p>
  {/if}

  {#if view.action === Action.OpenEditor && status.sid}
    <a class="primary" href="/s/{status.sid}" data-testid="sandbox-open">Open editor</a>
  {:else if view.action === Action.ConnectGithub && view.href}
    <a class="primary" href={view.href} data-testid="sandbox-connect-github">Connect GitHub</a>
  {:else if view.action === Action.Dashboard && view.href}
    <a class="primary" href={view.href} data-testid="sandbox-dashboard">Back to dashboard</a>
  {:else if view.action === Action.Stay}
    <button class="primary" disabled={opening} onclick={() => act(Action.Stay)} data-testid="sandbox-stay">Stay</button>
  {:else if view.action === Action.Wake || view.action === Action.Retry}
    <button class="primary" disabled={opening || waitMs > 0} onclick={() => act(view.action)} data-testid="sandbox-wake">
      {#if waitMs > 0}Retry in {Math.ceil(waitMs / MS_PER_SECOND)} s{:else}{view.action === Action.Wake ? 'Wake' : 'Retry'}{/if}
    </button>
  {/if}
</main>

<style>
  .sandbox {
    --accent: #ff5100;
    --blue: #2f6bff;
    max-width: 480px;
    margin: 0 auto;
    padding: 64px 16px;
    display: grid;
    gap: 16px;
    color: #f4f4f5;
  }
  h1 {
    font-size: 24px;
    margin: 0;
  }
  .message {
    margin: 0;
    opacity: 0.85;
  }
  .meta {
    margin: 0;
    font-size: 13px;
    opacity: 0.6;
    font-variant-numeric: tabular-nums;
  }
  .primary {
    justify-self: start;
    padding: 12px 18px;
    min-height: 44px;
    border-radius: 8px;
    border: 0;
    background: var(--accent);
    color: #fff;
    font: inherit;
    font-weight: 600;
    text-decoration: none;
    cursor: pointer;
  }
  .primary:disabled {
    opacity: 0.5;
    cursor: default;
  }
  .progress {
    height: 4px;
    border-radius: 2px;
    background: rgb(255 255 255 / 0.12);
    overflow: hidden;
  }
  .progress span {
    display: block;
    width: 40%;
    height: 100%;
    background: var(--blue);
    animation: slide 1.4s ease-in-out infinite;
  }
  @keyframes slide {
    from {
      transform: translateX(-100%);
    }
    to {
      transform: translateX(250%);
    }
  }
  .sandbox[data-phase='warning'] .message {
    color: var(--accent);
    opacity: 1;
  }
  .sandbox[data-phase='failed'] .message,
  .sandbox[data-phase='blocked'] .message {
    opacity: 1;
  }
</style>
