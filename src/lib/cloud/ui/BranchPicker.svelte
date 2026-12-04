<script lang="ts">
  import { _ } from 'svelte-i18n';
  import AppHead from '$lib/components/app/AppHead.svelte';
  import { branchesMatching, enterBranch } from '../client/picker';

  type Props = {
    repo: { name: string; branch: string };
    branches: string[];
    selected: string;
    onselect: (branch: string) => void;
    onback: () => void;
    onopen: () => void;
  };

  let { repo, branches, selected, onselect, onback, onopen }: Props = $props();

  let query = $state('');

  const matches = $derived(branchesMatching(branches, query));
  const names = $derived(repo.branch || query.trim() ? matches : ['', ...matches]);

  function submit(event: Event) {
    event.preventDefault();
    const picked = enterBranch(matches, selected);
    if (picked === undefined) {
      return;
    }

    onselect(picked);
    onopen();
  }
</script>

<AppHead title={repo.name.split('/').pop() ?? repo.name} lead={repo.name}>
  {#snippet actions()}
    <button class="fd-pill" type="button" onclick={onback}>{$_('app.cloud.branch.back')}</button>
    <button class="fd-pill primary" type="button" onclick={onopen}>{$_('app.cloud.branch.open')}</button>
  {/snippet}
</AppHead>

<form class="pick-search" onsubmit={submit}>
  <input class="fd-input" bind:value={query} placeholder={$_('app.cloud.branch.search')} aria-label={$_('app.cloud.branch.search')} />
</form>

<ul class="fd-row-list">
  {#each names as name (name)}
    <li>
      <button class="fd-row" type="button" data-testid="branch-row" aria-pressed={name === selected} onclick={() => onselect(name)}>
        <span class="name">{name || $_('app.cloud.branch.default')}</span>
        {#if name && name === repo.branch}<span class="aside end">{$_('app.cloud.branch.default')}</span>{/if}
      </button>
    </li>
  {:else}
    <li class="fd-line">{$_('app.cloud.branch.noMatch')}</li>
  {/each}
</ul>

<style>
  .pick-search {
    display: flex;
    margin: 0 0 var(--sx-s4);
  }
</style>
