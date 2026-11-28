<script lang="ts">
  import Plus from '@lucide/svelte/icons/plus';
  import type { LibraryEntry } from '../messages';
  import ActionBanner from './ActionBanner.svelte';
  import { freshKeys } from './fresh-keys.svelte';
  import NewPage from './NewPage.svelte';
  import type { PageRow } from './pages';

  type Props = { rows: PageRow[]; items: LibraryEntry[]; onopen: (route: string) => void; onlibrary: () => void; oncreate: (route: string, item: string | null) => void; oncanvas?: () => void };

  let { rows, items, onopen, onlibrary, oncreate, oncanvas }: Props = $props();

  let creating = $state(false);

  const fresh = freshKeys(() => rows.map((row) => row.route));
  const firstPathOf = (row: PageRow) => (row.dynamic ? (row.examples[0]?.path ?? row.notFound?.path ?? null) : row.route);
  const isCurrent = (row: PageRow) => row.current || row.examples.some((example) => example.current) || row.notFound?.current === true;

  function toggleNew() {
    creating = !creating;
    if (creating) {
      onlibrary();
    }
  }
</script>

{#if oncanvas}<ActionBanner testid="canvas-open-pages" onopen={oncanvas} />{/if}
<ActionBanner title="New page" testid="new-page" icon={Plus} onopen={toggleNew} />
{#if creating}<NewPage {items} {oncreate} ondone={() => (creating = false)} />{/if}

<ul class="pages" data-testid="pages">
  {#each rows as row (row.route)}
    <li>
      <button type="button" class="page" class:on={isCurrent(row)} class:fresh={fresh.has(row.route)} aria-current={isCurrent(row) ? 'page' : undefined} title={`Open ${row.route}`} data-testid="page-row" data-route={row.route} onclick={() => onopen(firstPathOf(row) ?? row.route)}>
        <span class="route">{row.route}</span>
      </button>
    </li>
  {:else}
    <li class="empty" data-testid="pages-empty">No pages found yet. Pages you visit in the preview appear here.</li>
  {/each}
</ul>

<style>
  .pages {
    margin: 0;
    padding: 4px 0;
    list-style: none;
  }

  .page {
    display: flex;
    align-items: center;
    gap: 6px;
    box-sizing: border-box;
    width: 100%;
    height: 26px;
    padding: 0 12px;
    border: 0;
    background: none;
    color: var(--ui-text-2);
    font: inherit;
    font-size: var(--ui-text-sm);
    text-align: left;
    cursor: pointer;
  }

  button.page:hover {
    background: var(--ui-input);
    color: var(--ui-text);
  }

  .page.fresh {
    animation: flash 2.5s ease-out;
  }

  @keyframes flash {
    from {
      background: color-mix(in srgb, var(--ui-accent) 35%, transparent);
    }
  }

  .page.on {
    background: var(--ui-input);
    color: var(--ui-text);
  }

  .route {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .empty {
    padding: 8px 12px;
    color: var(--ui-text-2);
    font-size: var(--ui-text-xs);
  }
</style>
