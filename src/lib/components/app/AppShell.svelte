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
  import '$lib/app/desktop-look.css';
  import '../../../../packages/desktop-ui/tokens.css';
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
  let menuHost = $state<HTMLElement | null>(null);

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

<div class="shell fd">
  <a class="brand" href={DASHBOARD_PATH} aria-label="feega"><FeegaMark size={20} /><Wordmark /></a>

  {#if workspaces.length > 1}
    <DropdownMenu.Root>
      <DropdownMenu.Trigger class="team" data-testid="team-switcher" disabled={switching}>
        <span class="team-name">{org.name}</span>
        <ChevronsUpDownIcon size={14} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="start" class="fd-menu" portalProps={{ to: menuHost ?? undefined }}>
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
    <DropdownMenu.Trigger class="account" data-testid="account-menu"><span class="avatar">{label[0]}</span><span class="account-name">{label}</span></DropdownMenu.Trigger>
    <DropdownMenu.Content align="end" class="fd-menu" portalProps={{ to: menuHost ?? undefined }}>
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
    <div class="dash">
      {@render children()}
    </div>
  </main>

  <div class="menu-host" bind:this={menuHost}></div>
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
  }

  .brand {
    grid-area: brand;
    display: flex;
    align-items: center;
    gap: var(--sx-s2);
    height: 34px;
    margin: var(--sx-s4) var(--sx-s4) var(--sx-s2);
    padding-left: var(--sx-s2);
    color: #fff;
    text-decoration: none;
  }

  .brand :global(.wordmark) {
    font-size: 22px;
    font-weight: var(--sx-w-body);
    letter-spacing: var(--sx-track-title);
  }

  .shell > :global(.team) {
    grid-area: team;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--sx-s2);
    margin: 0 var(--sx-s3) var(--sx-s4);
    padding: 0 14px;
    height: 34px;
    border: 0;
    border-radius: 999px;
    background: none;
    color: var(--sx-ink-2);
    font: inherit;
    text-align: left;
  }

  .shell > :global(button.team:hover) {
    background: var(--sx-hover);
    color: #fff;
  }

  .shell > :global(.team:focus-visible),
  .shell > :global(.account:focus-visible),
  .nav a:focus-visible {
    outline: 2px solid var(--sx-accent);
    outline-offset: 2px;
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
    gap: var(--sx-s1);
    padding: 0 var(--sx-s3);
    position: sticky;
    top: 0;
  }

  .nav a {
    display: flex;
    align-items: center;
    gap: var(--sx-s2);
    height: 34px;
    padding: 0 14px;
    border-radius: 999px;
    color: var(--sx-ink-2);
    text-decoration: none;
    text-transform: lowercase;
    transition: background 150ms var(--fd-ease), color 150ms var(--fd-ease);
  }

  .nav a:hover {
    background: var(--sx-hover);
    color: #fff;
  }

  .nav a[aria-current='page'] {
    background: var(--sx-pill);
    color: #fff;
  }

  .shell > :global(.account) {
    grid-area: account;
    align-self: end;
    display: flex;
    align-items: center;
    gap: var(--sx-s2);
    height: 34px;
    margin: var(--sx-s4) var(--sx-s3);
    padding: 0 14px 0 5px;
    border: 0;
    border-radius: 999px;
    background: none;
    color: var(--sx-ink-2);
    font: inherit;
    text-align: left;
    overflow: hidden;
  }

  .shell > :global(.account:hover) {
    background: var(--sx-hover);
    color: #fff;
  }

  .shell :global(.avatar) {
    display: grid;
    flex: none;
    place-items: center;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--sx-accent);
    color: #000;
    font-size: 12px;
    font-weight: 600;
    text-transform: uppercase;
  }

  .shell :global(.account-name) {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .main {
    background: var(--fd-app);
    grid-area: main;
    min-width: 0;
    overflow-y: auto;
  }

  .menu-host {
    display: contents;
  }

  .dash {
    position: static;
    z-index: auto;
    width: min(1040px, 100%);
    margin: 0 auto;
    padding: 48px 40px 80px;
  }

  .shell :global(.fd-menu) {
    padding: var(--sx-s2);
    background: #161616;
    border: 1px solid rgb(255 255 255 / 0.1);
    border-radius: var(--sx-radius-xl);
  }

  .shell :global(.fd-menu [data-slot='dropdown-menu-item']) {
    min-height: 40px;
    padding: 0 12px;
    border-radius: 10px;
    font-size: 15px;
  }

  .shell :global(.fd-menu [data-slot='dropdown-menu-item'][data-highlighted]) {
    background: var(--sx-pill);
  }

  .who,
  .email {
    display: block;
  }

  .email {
    color: var(--sx-ink-3);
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
    text-transform: lowercase;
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
      margin: var(--sx-s2) var(--sx-s2);
    }

    .shell > :global(.team) {
      justify-content: flex-start;
      min-width: 0;
    }

    .shell > :global(.account) {
      max-width: 40vw;
    }

    .nav {
      position: fixed;
      inset: auto 0 0 0;
      z-index: 20;
      flex-direction: row;
      justify-content: space-around;
      gap: 0;
      padding: var(--sx-s2) var(--sx-s2) calc(var(--sx-s2) + env(safe-area-inset-bottom));
      background: var(--fd-card);
    }

    .nav a {
      flex: 1;
      flex-direction: column;
      justify-content: center;
      gap: 2px;
      height: auto;
      padding: var(--sx-s2) 0;
      font-size: 12px;
    }

    .dash {
      padding: var(--sx-s4) var(--sx-s4) var(--sx-s6);
    }
  }
</style>
