import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import '$lib/i18n';
import Page from './+page.svelte';
import { PresenceKind, type ProjectCard } from '$lib/projects/card';

const CARD: ProjectCard = {
  id: 'p1',
  name: 'Landing',
  framework: 'next',
  repo: 'ada/site',
  branch: 'main',
  presence: [{ kind: PresenceKind.Cloud, who: 'Marco', avatar: null }],
  liveLinkId: null,
  at: '2026-12-03T10:00:00Z'
};

function page(projects: ProjectCard[]) {
  return render(Page, { props: { data: { projects }, form: null } as never }).body;
}

describe('the /app projects page', () => {
  it('has one lowercase title', () => {
    expect(page([])).toMatch(/<h1[^>]*>projects<\/h1>/);
  });

  it('tells how to get a first project and leads to the repo picker', () => {
    const body = page([]);

    expect(body).toContain('No projects yet. Open one with npx feega, the desktop app or the VS Code extension, signed in.');
    expect(body).toContain('href="/app/p/new"');
    expect(body).toMatch(/<a[^>]*href="\/app\/p\/new"[^>]*data-sveltekit-reload/);
    expect(body).toContain('>Open repo<');
    expect(body).toContain('aria-label="Open a GitHub repo in the browser"');
  });

  it('starts a new project from the header and from a big card, next to open repo', () => {
    const body = page([CARD]);

    expect(body).toMatch(/<a class="fd-pill primary" href="\/app\/new"[^>]*>New project<\/a>/);
    expect(body).toMatch(/data-testid="start-new"/);
    expect(body).toMatch(/data-testid="start-open"/);
    expect(body.match(/href="\/app\/new"/g)).toHaveLength(2);
    expect(body.match(/href="\/app\/p\/new"/g)).toHaveLength(2);
  });

  it('draws one card per project and no empty state', () => {
    const body = page([CARD, { ...CARD, id: 'p2', name: 'Docs' }]);

    expect(body.match(/data-testid="project-card"/g)).toHaveLength(2);
    expect(body).not.toContain('No projects yet');
  });

  it('has no create form', () => {
    expect(page([])).not.toContain('<form');
  });
});
