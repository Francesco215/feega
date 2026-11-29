<script lang="ts">
  import CloseButton from './CloseButton.svelte';
  import type { WhatsNew } from '../host/whats-new';

  type Props = { whatsNew: WhatsNew | null; update: string | null; updateHow: string | null; askEmail: boolean; onlink: (url: string) => void; onemail: (email: string | null) => void };

  let { whatsNew, update, updateHow, askEmail, onlink, onemail }: Props = $props();

  let newClosed = $state(false);
  let updateClosed = $state(false);
  let email = $state('');
  let thanked = $state(false);
  let emailClosed = $state(false);

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    onemail(email.trim());
    thanked = true;
  };
</script>

<div class="stack">
  {#if update && !updateClosed}
    <div class="card" data-testid="update-notice" role="status">
      <div class="head"><b>Feega {update} is out</b><CloseButton onclose={() => (updateClosed = true)} /></div>
      {#if updateHow}<span class="muted">{updateHow}</span>{/if}
    </div>
  {/if}
  {#if whatsNew && !newClosed}
    <div class="card" data-testid="whats-new" role="status">
      <div class="head"><b>New in Feega {whatsNew.version}</b><CloseButton onclose={() => (newClosed = true)} /></div>
      <ul>
        {#each whatsNew.highlights as line (line)}<li>{line}</li>{/each}
      </ul>
      <button type="button" class="link" onclick={() => onlink(whatsNew.url)}>Full changelog</button>
    </div>
  {/if}
  {#if askEmail && !emailClosed}
    <div class="card" data-testid="email-ask" role="status">
      {#if thanked}
        <div class="head"><span>Thanks. Updates will reach you.</span><CloseButton onclose={() => (emailClosed = true)} /></div>
      {:else}
        <div class="head"><b>Get Feega updates?</b><CloseButton onclose={() => onemail(null)} /></div>
        <form onsubmit={submit}>
          <input type="email" required placeholder="you@example.com" aria-label="Email" bind:value={email} />
          <button type="submit" class="send">Send</button>
        </form>
        <span class="muted">No account needed.</span>
      {/if}
    </div>
  {/if}
</div>

<style>
  .stack {
    position: absolute;
    right: 16px;
    bottom: 16px;
    z-index: 3;
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: 260px;
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 8px 10px;
    border-radius: var(--ui-radius-md);
    background: var(--ui-float);
    box-shadow: 0 0 0 1px var(--ui-divider), 0 4px 12px rgb(0 0 0 / 0.15);
    color: var(--ui-text);
    font-size: var(--ui-text-sm);
  }

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .head b {
    font-weight: 500;
  }

  ul {
    margin: 0;
    padding-left: 16px;
    color: var(--ui-text-2);
    font-size: var(--ui-text-xs);
  }

  .muted {
    color: var(--ui-text-2);
    font-size: var(--ui-text-xs);
  }

  .link {
    align-self: flex-start;
    padding: 0;
    border: 0;
    background: none;
    color: var(--ui-accent);
    font: inherit;
    font-size: var(--ui-text-xs);
    cursor: pointer;
  }

  form {
    display: flex;
    gap: 6px;
  }

  input {
    flex: 1;
    min-width: 0;
    padding: 4px 8px;
    border: 0;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-input);
    box-shadow: 0 0 0 1px var(--ui-divider);
    color: var(--ui-text);
    font: inherit;
    font-size: var(--ui-text-xs);
  }

  .send {
    padding: 4px 10px;
    border: 0;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-accent);
    color: #fff;
    font: inherit;
    font-size: var(--ui-text-xs);
    cursor: pointer;
  }
</style>
