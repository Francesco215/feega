<script lang="ts">
  import { onMount } from 'svelte';
  import BootStatus from '$lib/cloud/ui/BootStatus.svelte';
  import { Action, backoffMs, bootOf, problemOf, viewOf, type Reply, type View } from '$lib/cloud/client/sandbox-view';

  let { data } = $props();

  type Status = { state: string | null; sid: string | null; warnInMs: number | null };

  const POLL_MS = 4000;
  const TICK_MS = 1000;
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

  const view = $derived(problem && !opening ? problem : viewOf({ state: status.state, warnInMs: status.warnInMs, member: data.member, opening }));
  const waitMs = $derived(Math.max(0, retryAt - now));
  const boot = $derived(bootOf(view, waitMs));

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

{#if boot}
  <BootStatus repo={data.name} phase={boot.phase} failure="" exit={null} refused={null} crash={null} problem={boot.problem} onretry={() => act(view.action)} log={() => ''} />
{:else}
  <main class="sandbox" data-testid="sandbox-page" data-phase={view.phase}>
    <h1>{data.name}</h1>
    <p class="message" data-testid="sandbox-message">{view.message}</p>

    {#if view.action === Action.OpenEditor && status.sid}
      <a class="fd-pill primary" href="/s/{status.sid}" data-testid="sandbox-open">Open editor</a>
    {:else if view.action === Action.Stay}
      <button class="fd-pill primary" type="button" disabled={opening} onclick={() => act(Action.Stay)} data-testid="sandbox-stay">Stay</button>
    {/if}
  </main>
{/if}

<style>
  .sandbox {
    max-width: 480px;
    margin: 0 auto;
    padding: 64px 16px;
    display: grid;
    gap: 16px;
    justify-items: start;
  }
  h1 {
    font-size: 24px;
    margin: 0;
  }
  .message {
    margin: 0;
    opacity: 0.8;
  }
  .sandbox[data-phase='warning'] .message {
    color: #ff5100;
    opacity: 1;
  }
</style>
