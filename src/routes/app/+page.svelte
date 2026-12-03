<script lang="ts">
  import { _ } from 'svelte-i18n';
  import PageTitle from '$lib/components/PageTitle.svelte';
  import ProjectCard from '$lib/components/app/ProjectCard.svelte';
  import { Button } from '$lib/components/ui/button';
  import { NEW_PROJECT_PATH } from '$lib/projects/paths';

  let { data } = $props();
</script>

<svelte:head><title>Projects · Feega</title></svelte:head>

<div class="frame" data-testid="projects">
  <header>
    <PageTitle text={$_('app.projects.title')} />
    {#if data.projects.length}
      <Button href={NEW_PROJECT_PATH} variant="secondary">{$_('app.projects.openRepo')}</Button>
    {/if}
  </header>

  {#if data.projects.length}
    <div class="grid">
      {#each data.projects as project (project.id)}
        <ProjectCard {project} />
      {/each}
    </div>
  {:else}
    <div class="empty" data-testid="projects-empty">
      <p>{$_('app.projects.empty')}</p>
      <Button href={NEW_PROJECT_PATH} variant="secondary">{$_('app.projects.openRepo')}</Button>
    </div>
  {/if}
</div>

<style>
  .frame {
    width: 100%;
    max-width: 1120px;
    margin-inline: auto;
    padding: var(--ui-space-8) var(--ui-space-6) var(--ui-space-8);
  }

  header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--ui-space-4);
    margin-bottom: var(--ui-space-8);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
    gap: var(--ui-space-3);
  }

  .empty {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--ui-space-4);
    max-width: 480px;
  }

  .empty p {
    margin: 0;
    font-size: var(--ui-text-lg);
    line-height: var(--ui-leading);
    color: var(--ui-text-secondary);
  }

  @media (max-width: 767px) {
    .frame {
      padding: var(--ui-space-4) var(--ui-space-4) var(--ui-space-6);
    }

    header {
      margin-bottom: var(--ui-space-6);
    }
  }
</style>
