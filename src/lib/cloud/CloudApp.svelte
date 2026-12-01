<script lang="ts">
  import { onMount } from 'svelte';
  import '../../../desktop/src/renderer/tokens.css';
  import '../../../desktop/src/renderer/fonts.css';
  import '../../../inspect/src/webview/tab-bar.css';
  import '../../../desktop/src/renderer/style.css';
  import './client/cloud.css';
  import { CLOUD_PATH, CloudAccess, CLOUD_WAITLIST_MAILTO, VmPhase } from './access';

  let { access }: { access: CloudAccess } = $props();
  let isolated = $state(true);

  onMount(() => {
    if (access !== CloudAccess.Granted) {
      return;
    }
    if (!crossOriginIsolated) {
      isolated = false;
      return;
    }

    void import('./client/app').then(() => import('./client/shell'));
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
    <a href={CLOUD_PATH} data-sveltekit-reload>Reload</a>
  </main>
{:else}
  <header id="bar" class="tab-bar"></header>
  <main id="main"></main>
  <section id="project" hidden>
    <iframe id="editor" title="Feega editor"></iframe>
  </section>
  <div id="project-tools" class="project-tools" hidden>
    <span id="people"></span>
    <span id="editing"></span>
    <span id="refused" hidden></span>
    <a id="join" class="pill primary small" hidden>sign in</a>
    <a id="pr" target="_blank" rel="noopener" hidden></a>
    <button id="local" class="pill outline small" disabled>use with local agent</button>
    <button id="export" class="pill outline small" disabled>download patch</button>
    <button id="pull" class="pill primary small" disabled hidden>open pull request</button>
  </div>
  <div hidden>
    <span id="phase"></span>
    <pre id="log"></pre>
  </div>
  <dialog id="connect" class="connect">
    <p>Run in a terminal on your computer, then ask your coding agent:</p>
    <pre id="command"></pre>
    <p id="computer">waiting for your computer…</p>
    <form method="dialog"><button id="copy" class="pill outline small" type="button">copy</button> <button class="pill primary small">close</button></form>
  </dialog>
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
