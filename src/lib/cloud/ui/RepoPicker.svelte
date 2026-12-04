<script lang="ts">
  import { _ } from 'svelte-i18n';
  import AppHead from '$lib/components/app/AppHead.svelte';
  import { NEW_PROJECT_PATH } from '$lib/projects/paths';
  import { agoAt } from '../../../../packages/desktop-ui/src/ago';
  import { SignIn, type Account, type Repo } from '../client/account';
  import { CLOUD_API } from '../client/api-paths';
  import { byUpdate, repoOf, reposMatching } from '../client/picker';

  type Props = {
    account: Account | null;
    repos: Repo[] | null;
    installUrl: string;
    needsInstall: boolean;
    onchoose: (name: string, branch: string, ref?: string) => void;
  };

  let { account, repos, installUrl, needsInstall, onchoose }: Props = $props();

  let query = $state('');
  let typed = $state('');

  const connectHref = `${CLOUD_API.signIn}?${new URLSearchParams({ next: NEW_PROJECT_PATH })}`;
  const github = $derived(account?.signIn ?? null);
  const shown = $derived(repos ? byUpdate(reposMatching(repos, query)) : []);

  const shortName = (name: string) => name.split('/').pop() ?? name;
  const ownerOf = (name: string) => name.split('/')[0];

  function openTyped() {
    if (!typed.trim()) {
      return;
    }

    const { repo, ref } = repoOf(typed);
    onchoose(repo, '', ref);
  }
</script>

<AppHead title={$_('app.cloud.picker.title')} />

{#if github === SignIn.SignedOut}
  <section class="fd-card" data-testid="connect-github">
    <h2>{$_('app.cloud.picker.connectTitle')}</h2>
    <p>{$_('app.cloud.picker.connectBody')}</p>
    <a class="fd-pill primary" href={connectHref} data-sveltekit-reload>{$_('app.cloud.picker.connect')}</a>
  </section>
{/if}

{#if github === SignIn.Unavailable}
  <section class="fd-card" data-testid="github-unavailable">
    <p>{$_('app.cloud.picker.unavailable')}</p>
  </section>
{/if}

{#if github === SignIn.SignedIn && needsInstall && installUrl}
  <section class="fd-card" data-testid="give-access">
    <h2>{$_('app.cloud.picker.accessTitle')}</h2>
    <p>{$_('app.cloud.picker.accessBody')}</p>
    <a class="fd-pill primary" href={installUrl} target="_blank" rel="noopener">{$_('app.cloud.picker.giveAccess')}</a>
  </section>
{/if}

{#if github === SignIn.SignedIn}
  <div class="pick-search">
    <input class="fd-input" bind:value={query} placeholder={$_('app.cloud.picker.search')} aria-label={$_('app.cloud.picker.search')} />
    {#if installUrl}
      <a class="fd-pill small" href={installUrl} target="_blank" rel="noopener">{$_('app.cloud.picker.addRepos')}</a>
    {/if}
  </div>

  {#if repos === null}
    <div class="fd-row-list"><p class="fd-line">{$_('app.cloud.picker.loading')}</p></div>
  {:else if shown.length}
    <ul class="fd-row-list">
      {#each shown as repo (repo.name)}
        <li>
          <button class="fd-row" type="button" data-testid="repo-row" onclick={() => onchoose(repo.name, repo.branch)}>
            <span class="name">{shortName(repo.name)}</span>
            <span class="aside">{ownerOf(repo.name)}</span>
            {#if repo.private}<span class="fd-badge">{$_('app.cloud.picker.private')}</span>{/if}
            {#if repo.updated}<span class="aside end">{agoAt(Date.parse(repo.updated), Date.now())}</span>{/if}
          </button>
        </li>
      {/each}
    </ul>
  {:else}
    <div class="fd-row-list"><p class="fd-line">{$_('app.cloud.picker.noMatch')}</p></div>
  {/if}
{/if}

{#if github !== null}
  <section class="fd-card" class:after-list={github === SignIn.SignedIn} data-testid="public-repo">
    <h2>{$_('app.cloud.picker.publicTitle')}</h2>
    <p>{$_('app.cloud.picker.publicBody')}</p>
    <form class="field" onsubmit={(event) => (event.preventDefault(), openTyped())}>
      <input class="fd-input" bind:value={typed} placeholder={$_('app.cloud.picker.publicPlaceholder')} aria-label={$_('app.cloud.picker.publicTitle')} />
      <button class="fd-pill" type="submit">{$_('app.cloud.picker.open')}</button>
    </form>
  </section>
{/if}

<style>
  .field,
  .pick-search {
    display: flex;
    gap: var(--sx-s2);
    align-items: center;
    width: 100%;
    max-width: 560px;
  }

  .pick-search {
    max-width: none;
    margin: var(--sx-s6) 0 var(--sx-s4);
  }

  .after-list {
    margin-top: var(--sx-s5);
  }

  .fd-line {
    margin: 0;
  }
</style>
