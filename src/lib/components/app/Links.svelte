<script lang="ts">
  import { _ } from 'svelte-i18n';
  import { Button } from '$lib/components/ui/button';
  import { LINK_KIND_EXPLAINER, LINK_KIND_NAME, LinkKind } from '$lib/cloud/link-kind';
  import { isOpenable, isRunning, LinkAccess, LinkFilter, LinkRelation, LinkStatus, matches, sharePathOf, type Link } from '$lib/cloud/links';

  const COPIED_MS = 1500;
  const FILTERS = [
    { id: LinkFilter.All, label: 'app.links.all' },
    { id: LinkFilter.Hosted, label: 'app.links.shared' },
    { id: LinkFilter.Opened, label: 'app.links.opened' }
  ];

  let { links }: { links: Link[] } = $props();

  let filter = $state(LinkFilter.All);
  let copiedId = $state<string | null>(null);

  const shown = $derived(links.filter((link) => matches(link, filter)));

  function statusLabel(link: Link): string {
    if (link.access === LinkAccess.Unavailable) {
      return 'app.links.unavailable';
    }

    return `app.links.${link.status}`;
  }

  function when(iso: string): string {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  async function copy(id: string) {
    await navigator.clipboard.writeText(`${location.origin}${sharePathOf(id)}`);
    copiedId = id;
    setTimeout(() => (copiedId = null), COPIED_MS);
  }
</script>

<section class="links" data-testid="links">
  <header>
    <h2>{$_('app.links.title')}</h2>
    {#if links.length}
      <nav>
        {#each FILTERS as item (item.id)}
          <button type="button" class:active={filter === item.id} onclick={() => (filter = item.id)}>{$_(item.label)}</button>
        {/each}
      </nav>
    {/if}
  </header>

  <p class="kinds" data-testid="link-kinds"><strong>{LINK_KIND_NAME[LinkKind.Live]}</strong> {LINK_KIND_EXPLAINER[LinkKind.Live]}<br /><strong>{LINK_KIND_NAME[LinkKind.Cloud]}</strong> {LINK_KIND_EXPLAINER[LinkKind.Cloud]}</p>

  {#if !links.length}
    <p class="empty" data-testid="links-empty">{$_('app.links.empty')}</p>
  {:else}
    <ul>
      {#each shown as link (link.id)}
        <li data-testid="link-row" data-status={link.status} data-access={link.access}>
          <div class="info">
            <span class="name">{link.name} <span class="kind" data-testid="link-kind" data-kind={link.kind} title={LINK_KIND_EXPLAINER[link.kind]}>{LINK_KIND_NAME[link.kind]}</span></span>
            <span class="meta">
              {#if link.relation === LinkRelation.Opened && link.hostName}{$_('app.links.by', { values: { name: link.hostName } })} · {/if}
              {#if link.role}{$_(`app.links.role.${link.role}`)} · {/if}
              {$_(`app.links.visibility.${link.visibility}`)} · {when(link.startedAt)}
            </span>
          </div>
          <span class="status" class:live={link.status === LinkStatus.Live && isOpenable(link)}>{$_(statusLabel(link))}</span>
          <div class="actions">
            {#if link.relation === LinkRelation.Hosted && isRunning(link)}
              <Button variant="ghost" size="sm" onclick={() => copy(link.id)}>{copiedId === link.id ? $_('app.links.copied') : $_('app.links.copy')}</Button>
            {/if}
            {#if isOpenable(link)}
              <Button variant="secondary" size="sm" href={sharePathOf(link.id)}>{$_(link.status === LinkStatus.Offline ? 'app.links.openSnapshot' : 'app.links.open')}</Button>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .kinds {
    margin: 0 0 var(--ui-space-3);
    font-size: var(--ui-type-body);
    line-height: 1.5;
    color: var(--ui-text-secondary);
  }

  .kind {
    margin-left: var(--ui-space-2);
    padding: 1px 8px;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-wash);
    font-size: 12px;
    font-weight: 500;
    color: var(--ui-text-secondary);
  }

  .links {
    width: 100%;
    max-width: 720px;
    margin: 0 auto;
    padding: 0 var(--ui-space-4) var(--ui-space-8);
    color: var(--ui-text);
  }

  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--ui-space-3);
    margin-bottom: var(--ui-space-3);
  }

  h2 {
    margin: 0;
    font-size: var(--ui-text-xl);
    font-weight: 600;
    letter-spacing: -0.02em;
  }

  nav {
    display: flex;
    gap: var(--ui-space-3);
  }

  nav button {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    font-size: var(--ui-type-body);
    color: var(--ui-text-tertiary);
    cursor: pointer;
  }

  nav button.active {
    color: var(--ui-text);
  }

  nav button:focus-visible {
    outline: none;
    box-shadow: var(--ui-ring);
    border-radius: var(--ui-radius-sm);
  }

  ul {
    display: flex;
    flex-direction: column;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: var(--ui-space-3);
    padding: var(--ui-space-2) var(--ui-space-3);
    border-radius: var(--ui-radius-sm);
  }

  li:hover {
    background: var(--ui-wash);
  }

  li[data-status='ended'] .name,
  li[data-status='expired'] .name,
  li[data-access='unavailable'] .name {
    color: var(--ui-text-tertiary);
  }

  .info {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }

  .name {
    overflow: hidden;
    font-size: var(--ui-type-body);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .meta {
    overflow: hidden;
    font-size: var(--ui-text-xs);
    color: var(--ui-text-tertiary);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .status {
    min-width: 64px;
    text-align: right;
    font-family: var(--ui-mono);
    font-size: var(--ui-text-xs);
    color: var(--ui-text-tertiary);
  }

  .status.live {
    color: var(--ui-accent-text);
  }

  .actions {
    display: flex;
    justify-content: flex-end;
    min-width: 160px;
    gap: var(--ui-space-1);
  }

  .empty {
    margin: 0;
    font-size: var(--ui-type-body);
    color: var(--ui-text-tertiary);
  }
</style>
