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
  <div class="top">
    <h2>{project.name}</h2>
    {#if where}<p class="where">{where}</p>{/if}

    <ul class="presence">
      {#each project.presence as presence, i (i)}
        <li data-kind={presence.kind}>
          <span class="dot" class:idle={presence.kind === PresenceKind.Idle}></span>
          {presenceText(presence, now)}
        </li>
      {/each}
    </ul>

    <div class="actions">
      {#if browserHref}
        <a class="action" href={browserHref}>{$_('app.projects.openBrowser')}</a>
      {:else}
        <span class="hint">{$_('app.projects.pushToOpen')}</span>
      {/if}
      <a class="action" href={desktopHref}>{$_('app.projects.openDesktop')}</a>
      {#if project.liveLinkId}
        <button type="button" class="action" onclick={copyLive}>{copied ? $_('app.links.copied') : $_('app.projects.copyLive')}</button>
      {/if}
    </div>
  </div>

  <div class="meta">
    {#if project.framework}<span class="badge">{project.framework}</span>{/if}
  </div>
</article>

<style>
  .card {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 40px;
    min-width: 0;
    min-height: 192px;
    padding: 24px;
    border: 1px solid var(--sx-line);
    border-radius: var(--sx-radius-xl);
    background: var(--fd-card);
    color: #fff;
  }

  .top {
    min-width: 0;
  }

  h2 {
    margin: 0;
    overflow: hidden;
    font-size: 26px;
    font-weight: var(--sx-w-body);
    letter-spacing: var(--sx-track-title);
    line-height: 1.05;
    text-overflow: ellipsis;
    text-transform: lowercase;
    white-space: nowrap;
  }

  .where {
    margin: 10px 0 0;
    overflow: hidden;
    font-family: var(--sx-mono);
    font-size: 12px;
    color: var(--sx-ink-3);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .presence {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin: 12px 0 0;
    padding: 0;
    list-style: none;
    font-size: 13px;
    line-height: 1.3;
    color: var(--sx-ink-2);
  }

  .presence li {
    display: flex;
    align-items: center;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .dot {
    flex: none;
    width: 7px;
    height: 7px;
    margin-right: 8px;
    border-radius: 50%;
    background: #3ecf6e;
  }

  .dot.idle {
    background: var(--sx-ink-3);
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-top: 14px;
  }

  .action {
    display: inline-flex;
    align-items: center;
    min-height: 30px;
    padding: 0 14px;
    border: 1px solid rgb(255 255 255 / 0.3);
    border-radius: 999px;
    background: none;
    color: #fff;
    font: inherit;
    font-size: 13px;
    text-decoration: none;
    text-transform: lowercase;
    white-space: nowrap;
    cursor: pointer;
    transition: border-color 150ms var(--fd-ease);
  }

  .action:hover {
    border-color: #fff;
  }

  .action:focus-visible {
    outline: 2px solid var(--sx-accent);
    outline-offset: 2px;
  }

  .hint {
    font-size: 12px;
    color: var(--sx-ink-3);
  }

  .meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 26px;
    font-size: 13px;
    color: var(--sx-ink-3);
  }

  .badge {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border-radius: var(--sx-radius-md);
    background: var(--sx-pill);
    color: #fff;
    font-size: 13px;
    text-transform: lowercase;
  }
</style>
