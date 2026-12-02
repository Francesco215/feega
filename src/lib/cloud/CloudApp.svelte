<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/stores';
  import { version } from '$app/environment';
  import { browserStorage, clearedForBuild } from './client/stale-storage';
  import '../../../desktop/src/renderer/fonts.css';
  import tokens from '../../../desktop/src/renderer/tokens.css?inline';
  import tabBar from '../../../inspect/src/webview/tab-bar.css?inline';
  import desktop from '../../../desktop/src/renderer/style.css?inline';
  import cloud from './client/cloud.css?inline';
  import { mountShell } from './client/root';
  import { shadowCss } from './client/shadow-css';
  import { SHELL_MARKUP } from './client/shell-markup';
  import { CloudAccess, CLOUD_WAITLIST_MAILTO, VmPhase } from './access';

  let { access }: { access: CloudAccess } = $props();
  let isolated = $state(true);
  let host: HTMLElement | undefined = $state();

  onMount(() => {
    if (access !== CloudAccess.Granted) {
      return;
    }
    if (!crossOriginIsolated) {
      isolated = false;
      return;
    }

    mountShell(host as HTMLElement, shadowCss(tokens, tabBar, desktop, cloud), SHELL_MARKUP);
    void clearedForBuild(browserStorage(), version)
      .then(() => import('./client/app'))
      .then(() => import('./client/shell'));
  });
</script>

<svelte:head>
  <title>Feega Cloud</title>
</svelte:head>

{#if access !== CloudAccess.Granted}
  <main class="cloud-gate">
    <h1>Feega Cloud</h1>
    <p>Feega Cloud is invite-only.</p>
    <a href={CLOUD_WAITLIST_MAILTO}>Join the waitlist</a>
  </main>
{:else if !isolated}
  <main class="cloud-gate">
    <p data-testid="cloud-vm-phase">{VmPhase.NotIsolated}</p>
    <a href={`${$page.url.pathname}${$page.url.search}`} data-sveltekit-reload>Reload</a>
  </main>
{:else}
  <div class="cloud-host" bind:this={host}></div>
{/if}

<style>
  .cloud-gate {
    display: grid;
    gap: 12px;
    place-content: center;
    min-height: 100vh;
    text-align: center;
  }
</style>
