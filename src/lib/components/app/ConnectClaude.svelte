<script lang="ts">
  import { _ } from 'svelte-i18n';
  import CheckIcon from '@lucide/svelte/icons/check';
  import CopyIcon from '@lucide/svelte/icons/copy';
  import { AGENT_PROMPT, CLAUDE_CODE_COMMAND, PLUGIN_INSTALL_COMMAND, PLUGIN_MARKETPLACE_COMMAND, claudeConnectorLink } from '../../../../packages/connect/src/connect';

  const COPIED_MS = 1500;
  const ROWS = [
    { id: 'claudeCode', lines: [CLAUDE_CODE_COMMAND] },
    { id: 'plugin', lines: [PLUGIN_MARKETPLACE_COMMAND, PLUGIN_INSTALL_COMMAND] },
    { id: 'prompt', lines: [AGENT_PROMPT] }
  ];

  let copiedId = $state<string | null>(null);

  async function copy(id: string, lines: string[]) {
    await navigator.clipboard.writeText(lines.join('\n'));
    copiedId = id;
    setTimeout(() => (copiedId = null), COPIED_MS);
  }
</script>

<section class="connect" data-testid="connect-claude">
  <header>
    <div>
      <h2>{$_('app.connect.title')}</h2>
      <p class="lead">{$_('app.connect.lead')}</p>
    </div>
    <a class="add" href={claudeConnectorLink()} target="_blank" rel="noopener noreferrer" data-testid="add-to-claude">{$_('app.connect.addToClaude')}</a>
  </header>

  <ul>
    {#each ROWS as row (row.id)}
      <li>
        <div class="what">
          <span class="name">{$_(`app.connect.${row.id}`)}</span>
          <span class="hint">{$_(`app.connect.${row.id}Hint`)}</span>
        </div>
        <div class="code">
          <code>{#each row.lines as line (line)}<span>{line}</span>{/each}</code>
          <button type="button" data-testid="connect-copy" aria-label={copiedId === row.id ? $_('app.connect.copied') : $_('app.connect.copy')} title={copiedId === row.id ? $_('app.connect.copied') : $_('app.connect.copy')} onclick={() => copy(row.id, row.lines)}>
            {#if copiedId === row.id}<CheckIcon size={14} aria-hidden="true" />{:else}<CopyIcon size={14} aria-hidden="true" />{/if}
          </button>
        </div>
      </li>
    {/each}
  </ul>
</section>

<style>
  .connect {
    margin-top: 28px;
    padding: 24px;
    border: 1px solid rgb(255 255 255 / 0.12);
    border-radius: var(--sx-radius-xl);
    color: var(--sx-ink);
  }

  header {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 20px;
  }

  h2 {
    margin: 0 0 6px;
    font-size: 20px;
    font-weight: 600;
  }

  .lead {
    max-width: 560px;
    margin: 0;
    font-size: 14px;
    line-height: 1.5;
    color: var(--sx-ink-2);
  }

  .add {
    display: inline-flex;
    align-items: center;
    height: 36px;
    padding: 0 16px;
    border-radius: 999px;
    background: var(--sx-pill);
    font-size: 14px;
    color: #fff;
    text-decoration: none;
    white-space: nowrap;
  }

  .add:hover {
    background: var(--sx-hover);
  }

  .add:focus-visible,
  button:focus-visible {
    outline: 2px solid var(--sx-accent);
    outline-offset: 2px;
  }

  ul {
    display: grid;
    gap: 14px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    grid-template-columns: minmax(140px, 220px) 1fr;
    gap: 12px 20px;
    align-items: center;
  }

  .what {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .name {
    font-size: 14px;
    font-weight: 600;
  }

  .hint {
    font-size: 13px;
    color: var(--sx-ink-2);
  }

  .code {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    padding: 8px 8px 8px 14px;
    border-radius: var(--sx-radius-md);
    background: rgb(0 0 0 / 0.3);
  }

  code {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
    font-size: 13px;
    line-height: 1.5;
    overflow-x: auto;
    white-space: nowrap;
  }

  button {
    display: grid;
    flex: none;
    place-items: center;
    width: 30px;
    height: 30px;
    padding: 0;
    border: 0;
    border-radius: var(--sx-radius-md);
    background: none;
    color: var(--sx-ink-2);
    cursor: pointer;
  }

  button:hover {
    background: var(--sx-hover);
    color: #fff;
  }

  @media (max-width: 720px) {
    li {
      grid-template-columns: 1fr;
    }

    code {
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }
  }
</style>
