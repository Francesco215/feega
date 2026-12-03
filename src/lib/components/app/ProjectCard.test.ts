import { describe, expect, it } from 'vitest';
import { render } from 'svelte/server';
import '$lib/i18n';
import ProjectCardView from './ProjectCard.svelte';
import { PresenceKind, type ProjectCard } from '$lib/projects/card';

const CARD: ProjectCard = {
  id: 'p1',
  name: 'Landing',
  framework: 'next',
  repo: 'ada/site',
  branch: 'main',
  presence: [],
  liveLinkId: null
};

const draw = (card: Partial<ProjectCard>) => render(ProjectCardView, { props: { project: { ...CARD, ...card }, now: new Date('2026-12-03T12:00:00Z') } }).body;

describe('project card', () => {
  it('shows the name, the framework, the repo and the branch', () => {
    const body = draw({});

    expect(body).toContain('Landing');
    expect(body).toContain('next');
    expect(body).toContain('ada/site');
    expect(body).toContain('main');
  });

  it('shows one line per presence', () => {
    const body = draw({
      presence: [
        { kind: PresenceKind.Local, who: 'Andrea', device: 'MacBook' },
        { kind: PresenceKind.Live, viewers: 2 }
      ]
    });

    expect(body).toContain('Andrea · running on MacBook');
    expect(body).toContain('Live link · 2 viewing');
  });

  it('opens a project with a repo in the browser', () => {
    expect(draw({})).toContain('href="/app/p/ada--site?ref=main"');
  });

  it('asks to push a project with no repo, and offers no browser link', () => {
    const body = draw({ repo: null, branch: null });

    expect(body).toContain('Push to GitHub to open in browser');
    expect(body).not.toContain('/app/p/');
  });

  it('always offers to open on desktop, naming the repo and branch', () => {
    expect(draw({})).toContain('href="feega://open?repo=ada%2Fsite&amp;branch=main"');
    expect(draw({})).toContain('Open on desktop');
    expect(draw({ repo: null, branch: null })).toContain('href="feega://open"');
  });

  it('offers Copy Live link only when a Live link exists', () => {
    expect(draw({})).not.toContain('Copy Live link');
    expect(draw({ liveLinkId: 'aaaaaaaaaa' })).toContain('Copy Live link');
  });
});
