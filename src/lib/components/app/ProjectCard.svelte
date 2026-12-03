<script lang="ts">
  import { _ } from 'svelte-i18n';
  import { sharePathOf } from '$lib/cloud/links';
  import { PresenceKind, type ProjectCard } from '$lib/projects/card';
  import { desktopLinkOf, projectPathOf } from '$lib/projects/paths';
  import { presenceText } from '$lib/projects/presence-text';

  const COPIED_MS = 1500;

  let { project, now = new Date() }: { project: ProjectCard; now?: Date } = $props();

  let copied = $state(false);

  const browserHref = $derived(project.repo ? `${projectPathOf(project.repo)}${project.branch ? `?${new URLSearchParams({ ref: project.branch })}` : ''}` : null);
  const desktopHref = $derived(desktopLinkOf(project.repo, project.branch));
  const where = $derived([project.repo, project.branch].filter(Boolean).join(' · '));

  async function copyLive() {
    await navigator.clipboard.writeText(`${location.origin}${sharePathOf(project.liveLinkId ?? '')}`);
    copied = true;
    setTimeout(() => (copied = false), COPIED_MS);
  }
</script>

<article class="card" data-testid="project-card">
  <header>
    <h2>{project.name}</h2>
    {#if project.framework}<span class="framework">{project.framework}</span>{/if}
  </header>

  {#if where}<p class="where">{where}</p>{/if}

  <ul class="presence">
    {#each project.presence as presence, i (i)}
      <li data-kind={presence.kind}>
        <span class="dot" class:idle={presence.kind === PresenceKind.Idle}></span>
        {presenceText(presence, now)}
      </li>
    {/each}
  </ul>

  <footer>
    {#if browserHref}
      <a class="action primary" href={browserHref}>{$_('app.projects.openBrowser')}</a>
    {:else}
      <span class="hint">{$_('app.projects.pushToOpen')}</span>
    {/if}
    <a class="action" href={desktopHref}>{$_('app.projects.openDesktop')}</a>
    {#if project.liveLinkId}
      <button type="button" class="action" onclick={copyLive}>{copied ? $_('app.links.copied') : $_('app.projects.copyLive')}</button>
    {/if}
  </footer>
</article>

<style>
  .card {
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-2);
    padding: var(--ui-space-4);
    border-radius: var(--ui-radius-md);
    background: var(--ui-panel);
    color: var(--ui-text);
  }

  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--ui-space-2);
  }

  h2 {
    margin: 0;
    overflow: hidden;
    font-size: var(--ui-text-lg);
    font-weight: 600;
    letter-spacing: -0.01em;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .framework,
  .where {
    font-family: var(--ui-mono);
    font-size: var(--ui-text-sm);
    color: var(--ui-text-tertiary);
  }

  .where {
    margin: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .presence {
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-1);
    min-height: 2.6em;
    margin: var(--ui-space-2) 0;
    padding: 0;
    list-style: none;
    font-size: var(--ui-text-md);
    color: var(--ui-text-secondary);
  }

  .presence li {
    display: flex;
    align-items: center;
    gap: var(--ui-space-2);
  }

  .dot {
    flex: none;
    width: 6px;
    height: 6px;
    border-radius: var(--ui-radius-full);
    background: var(--ui-ok);
  }

  .dot.idle {
    background: var(--ui-text-disabled);
  }

  footer {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--ui-space-2);
    margin-top: auto;
  }

  .action {
    display: inline-flex;
    align-items: center;
    height: 28px;
    padding: 0 var(--ui-space-3);
    border: 0;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-input);
    color: var(--ui-text);
    font: inherit;
    font-size: var(--ui-text-md);
    text-decoration: none;
    cursor: pointer;
  }

  .action:hover {
    background: var(--ui-input-hover);
  }

  .action.primary {
    background: var(--ui-accent-solid);
    color: var(--ui-on-accent);
  }

  .action:focus-visible {
    outline: none;
    box-shadow: var(--ui-ring);
  }

  .hint {
    font-size: var(--ui-text-sm);
    color: var(--ui-text-tertiary);
  }
</style>
