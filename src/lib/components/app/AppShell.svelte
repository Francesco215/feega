<script lang="ts">
  import { _ } from 'svelte-i18n';
  import type { Component, Snippet } from 'svelte';
  import { invalidateAll } from '$app/navigation';
  import FolderIcon from '@lucide/svelte/icons/folder';
  import LinkIcon from '@lucide/svelte/icons/link-2';
  import UsersIcon from '@lucide/svelte/icons/users';
  import SettingsIcon from '@lucide/svelte/icons/settings';
  import ChevronsUpDownIcon from '@lucide/svelte/icons/chevrons-up-down';
  import FeegaMark from '$lib/components/FeegaMark.svelte';
  import Wordmark from './Wordmark.svelte';
  import * as DropdownMenu from '$lib/components/ui/dropdown-menu';
  import { signOutForm } from '$lib/auth/sign-out-form';
  import { activeNav, NAV_ITEMS, NavItem } from '$lib/app/nav';
  import { chooseWorkspace } from '$lib/dashboard/api';
  import { DASHBOARD_PATH, DASHBOARD_SETTINGS_HOME, TEAM_PATH } from '$lib/settings/paths';
  import { dashboardSettingsHref } from '$lib/components/settings/platforms';
  import { SettingsSection } from '$lib/settings/sections';
  import type { AppShell as Shell } from '$lib/server/dashboard/app-shell';

  type Props = { profile: Shell['profile']; org: Shell['org']; workspaces: Shell['workspaces']; pathname: string; children: Snippet };

  let { profile, org, workspaces, pathname, children }: Props = $props();

  const ICONS: Record<NavItem, Component<{ size?: number }>> = {
    [NavItem.Projects]: FolderIcon,
    [NavItem.Links]: LinkIcon,
    [NavItem.Team]: UsersIcon,
    [NavItem.Settings]: SettingsIcon
  };

  let switching = $state(false);

  const label = $derived(profile.name?.trim() || profile.email);
  const active = $derived(activeNav(pathname));

  async function switchTeam(orgId: string) {
    if (orgId === org.id) {
      return;
    }

    switching = true;
    await chooseWorkspace(orgId);
    await invalidateAll();
    switching = false;
  }
</script>

<div class="shell">
  <a class="brand" href={DASHBOARD_PATH} aria-label="feega"><FeegaMark size={20} /><Wordmark /></a>

  {#if workspaces.length > 1}
    <DropdownMenu.Root>
      <DropdownMenu.Trigger class="team" data-testid="team-switcher" disabled={switching}>
        <span class="team-name">{org.name}</span>
        <ChevronsUpDownIcon size={14} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="start">
        <DropdownMenu.Label>{$_('app.team.switch')}</DropdownMenu.Label>
        {#each workspaces as workspace (workspace.id)}
          <DropdownMenu.Item onSelect={() => switchTeam(workspace.id)}>{workspace.name}</DropdownMenu.Item>
        {/each}
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  {:else}
    <span class="team solo" data-testid="team-name"><span class="team-name">{org.name}</span></span>
  {/if}

  <nav class="nav" data-testid="app-nav" aria-label="Feega">
    {#each NAV_ITEMS as item (item.id)}
      {@const Icon = ICONS[item.id]}
      <a href={item.href} aria-current={item.id === active ? 'page' : undefined}>
        <Icon size={18} />
        <span>{$_(item.labelKey)}</span>
      </a>
    {/each}
  </nav>

  <DropdownMenu.Root>
    <DropdownMenu.Trigger class="account" data-testid="account-menu">{label}</DropdownMenu.Trigger>
    <DropdownMenu.Content align="end">
      <DropdownMenu.Label>
        <span class="who">{profile.name?.trim() ?? ''}</span>
        <span class="email">{profile.email}</span>
      </DropdownMenu.Label>
      <DropdownMenu.Separator />
      <DropdownMenu.Item><a class="entry" href={DASHBOARD_SETTINGS_HOME}>{$_('app.account.settings')}</a></DropdownMenu.Item>
      <DropdownMenu.Item><a class="entry" href={TEAM_PATH}>{$_('app.account.team')}</a></DropdownMenu.Item>
      <DropdownMenu.Item><a class="entry" href={dashboardSettingsHref(SettingsSection.Billing)}>{$_('app.account.billing')}</a></DropdownMenu.Item>
      <DropdownMenu.Item>
        <form method="POST" action="/auth/signout" use:signOutForm>
          <button type="submit" class="entry">{$_('app.account.signOut')}</button>
        </form>
      </DropdownMenu.Item>
    </DropdownMenu.Content>
  </DropdownMenu.Root>

  <main class="main">
    {@render children()}
  </main>
</div>

<style>
  .shell {
    --side-w: 232px;

    display: grid;
    grid-template-columns: var(--side-w) minmax(0, 1fr);
    grid-template-rows: auto auto 1fr auto;
    grid-template-areas:
      'brand main'
      'team main'
      'nav main'
      'account main';
    height: 100dvh;
    background: var(--ui-app);
    color: var(--ui-text);
  }

  .brand,
  .nav,
  .shell > :global(.team),
  .shell > :global(.account) {
    background: var(--ui-panel);
  }

  .brand {
    grid-area: brand;
    display: flex;
    align-items: center;
    gap: var(--ui-space-2);
    padding: var(--ui-space-4) var(--ui-space-4) var(--ui-space-2);
    color: var(--ui-text);
    text-decoration: none;
  }

  .shell > :global(.team) {
    grid-area: team;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ui-space-2);
    margin: 0;
    padding: var(--ui-space-2) var(--ui-space-4) var(--ui-space-4);
    border: 0;
    color: var(--ui-text-secondary);
    font-size: var(--ui-text-md);
    text-align: left;
  }

  .shell > :global(button.team:hover) {
    color: var(--ui-text);
  }

  .shell > :global(.team:focus-visible),
  .shell > :global(.account:focus-visible) {
    outline: none;
    box-shadow: inset var(--ui-ring);
  }

  .team-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .nav {
    grid-area: nav;
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-1);
    padding: 0 var(--ui-space-2);
    position: sticky;
    top: 0;
  }

  .nav a {
    display: flex;
    align-items: center;
    gap: var(--ui-space-3);
    padding: var(--ui-space-2) var(--ui-space-3);
    border-radius: var(--ui-radius-sm);
    color: var(--ui-text-secondary);
    font-size: var(--ui-text-lg);
    text-decoration: none;
    text-transform: lowercase;
  }

  .nav a:hover {
    background: var(--ui-wash);
    color: var(--ui-text);
  }

  .nav a[aria-current='page'] {
    background: var(--ui-wash);
    color: var(--ui-text);
  }

  .nav a:focus-visible {
    outline: none;
    box-shadow: var(--ui-ring);
  }

  .shell > :global(.account) {
    grid-area: account;
    align-self: end;
    position: sticky;
    bottom: 0;
    padding: var(--ui-space-4);
    border: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: var(--ui-text-secondary);
    font-size: var(--ui-text-md);
    text-align: left;
  }

  .shell > :global(.account:hover) {
    color: var(--ui-text);
  }

  .main {
    grid-area: main;
    min-width: 0;
    overflow-y: auto;
  }

  .who,
  .email {
    display: block;
  }

  .email {
    color: var(--ui-text-tertiary);
  }

  .entry {
    display: block;
    width: 100%;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: left;
    text-decoration: none;
  }

  @media (max-width: 767px) {
    .shell {
      grid-template-columns: auto minmax(0, 1fr) auto;
      grid-template-rows: auto 1fr;
      grid-template-areas:
        'brand team account'
        'main main main';
      height: auto;
      min-height: 100dvh;
      padding-bottom: calc(56px + env(safe-area-inset-bottom));
    }

    .brand,
    .shell > :global(.team),
    .shell > :global(.account) {
      align-self: center;
      padding: var(--ui-space-3) var(--ui-space-4);
      background: transparent;
    }

    .shell > :global(.team) {
      justify-content: flex-start;
      min-width: 0;
    }

    .shell > :global(.account) {
      position: static;
      max-width: 40vw;
    }

    .nav {
      position: fixed;
      inset: auto 0 0 0;
      z-index: 20;
      flex-direction: row;
      justify-content: space-around;
      gap: 0;
      padding: 0 0 env(safe-area-inset-bottom);
      background: var(--ui-panel);
    }

    .nav a {
      flex: 1;
      flex-direction: column;
      gap: 2px;
      padding: var(--ui-space-2) 0;
      border-radius: 0;
      font-size: var(--ui-text-xs);
    }

    .nav a[aria-current='page'] {
      background: transparent;
    }
  }
</style>
