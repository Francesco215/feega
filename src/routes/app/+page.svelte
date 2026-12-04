<script lang="ts">
  import { _ } from 'svelte-i18n';
  import AppHead from '$lib/components/app/AppHead.svelte';
  import ProjectCard from '$lib/components/app/ProjectCard.svelte';
  import HeroGlow from '$lib/components/app/HeroGlow.svelte';
  import { NEW_PROJECT_PATH } from '$lib/projects/paths';

  let { data } = $props();
</script>

<svelte:head><title>Projects · Feega</title></svelte:head>

<div class="page" data-testid="projects">
  <HeroGlow />
  <AppHead title={$_('app.projects.title')}>
    {#snippet actions()}
      {#if data.projects.length}
        <a class="fd-pill" href={NEW_PROJECT_PATH} data-sveltekit-reload aria-label={$_('app.projects.openRepoLabel')}>{$_('app.projects.openRepo')}</a>
      {/if}
    {/snippet}
  </AppHead>

  {#if data.projects.length}
    <div class="grid">
      {#each data.projects as project (project.id)}
        <ProjectCard {project} />
      {/each}
    </div>
  {:else}
    <div class="empty" data-testid="projects-empty">
      <p>{$_('app.projects.empty')}</p>
      <a class="fd-pill primary" href={NEW_PROJECT_PATH} data-sveltekit-reload aria-label={$_('app.projects.openRepoLabel')}>{$_('app.projects.openRepo')}</a>
    </div>
  {/if}
</div>

<style>
  .page {
    position: relative;
    isolation: isolate;
  }

  .page > :global(*:not(.glow)) {
    position: relative;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
    gap: 14px;
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: space-between;
    gap: 40px;
    min-height: 300px;
    padding: 36px;
    border: 1px solid rgb(255 81 0 / 0.35);
    border-radius: var(--sx-radius-xl);
    background: rgb(20 6 4 / 0.45);
    backdrop-filter: blur(24px) saturate(1.2);
  }

  .empty p {
    max-width: 640px;
    margin: 0;
    font-size: 17px;
    line-height: 1.5;
    color: var(--sx-ink-2);
    text-wrap: balance;
  }
</style>
