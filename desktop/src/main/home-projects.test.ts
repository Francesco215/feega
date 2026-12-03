import { describe, expect, it } from 'vitest';
import { HomeAction, homeRows, presenceLines, repoOfRemote, type AccountProject, type LocalRecent } from './home-projects';

const NOW = Date.parse('2026-12-03T12:00:00Z');
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const project = (over: Partial<AccountProject> = {}): AccountProject => ({ id: 'p1', name: 'shop', framework: 'next', repo: 'acme/shop', branch: 'main', presence: [], liveLinks: 0, lastEditedBy: null, lastEditedAt: null, ...over });

const recent = (over: Partial<LocalRecent> = {}): LocalRecent => ({ dir: '/work/shop', name: 'shop', framework: 'next', at: NOW - HOUR, repo: 'acme/shop', ...over });

describe('repoOfRemote', () => {
  it('reads owner/name from https and ssh remotes', () => {
    expect(repoOfRemote('https://github.com/acme/shop.git')).toBe('acme/shop');
    expect(repoOfRemote('git@github.com:acme/shop.git')).toBe('acme/shop');
    expect(repoOfRemote('https://github.com/Acme/Shop')).toBe('acme/shop');
  });

  it('is null for something that is not a GitHub remote', () => {
    expect(repoOfRemote('/srv/git/shop.git')).toBeNull();
  });
});

describe('presenceLines', () => {
  it('names who runs the project on which device', () => {
    const lines = presenceLines(project({ presence: [{ user: 'Andrea', surface: 'local', device: 'MacBook', since: NOW }] }), NOW);

    expect(lines).toEqual(['Andrea · running on MacBook']);
  });

  it('names who edits in Cloud', () => {
    const lines = presenceLines(project({ presence: [{ user: 'Marco', surface: 'cloud', device: 'Chrome', since: NOW }] }), NOW);

    expect(lines).toEqual(['Marco · editing in Cloud']);
  });

  it('counts the people on a Live link', () => {
    expect(presenceLines(project({ liveLinks: 2 }), NOW)).toEqual(['Live link · 2 viewing']);
  });

  it('falls back to the last edit when nobody is on it', () => {
    const lines = presenceLines(project({ lastEditedBy: 'Andrea', lastEditedAt: NOW - 2 * HOUR }), NOW);

    expect(lines).toEqual(['Last edited 2h ago by Andrea']);
  });

  it('is empty when there is nothing to say', () => {
    expect(presenceLines(project(), NOW)).toEqual([]);
  });
});

describe('homeRows', () => {
  it('shows a recent whose remote matches an account project as one row', () => {
    const rows = homeRows({ recents: [recent()], projects: [project()], now: NOW });

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ dir: '/work/shop', projectId: 'p1', action: HomeAction.OpenLocal });
  });

  it('keeps a recent with no account match as local only', () => {
    const rows = homeRows({ recents: [recent({ repo: null })], projects: [], now: NOW });

    expect(rows).toEqual([expect.objectContaining({ dir: '/work/shop', projectId: null, action: HomeAction.OpenLocal, lines: [] })]);
  });

  it('offers browser and clone for an account project with a repo that is not here', () => {
    const rows = homeRows({ recents: [], projects: [project()], now: NOW });

    expect(rows[0]).toMatchObject({ dir: null, action: HomeAction.OpenInBrowser, browserUrl: 'https://oh.feega.app/app/p/p1', cloneUrl: 'https://github.com/acme/shop.git' });
  });

  it('tells a repo-less project to be pushed to GitHub', () => {
    const rows = homeRows({ recents: [], projects: [project({ repo: null })], now: NOW });

    expect(rows[0]).toMatchObject({ action: HomeAction.PushToGitHub, browserUrl: null, cloneUrl: null });
  });

  it('lists local rows first, then account rows with active people first', () => {
    const idle = project({ id: 'idle', name: 'idle', repo: 'acme/idle', lastEditedAt: NOW - HOUR, lastEditedBy: 'Andrea' });
    const busy = project({ id: 'busy', name: 'busy', repo: 'acme/busy', presence: [{ user: 'Marco', surface: 'cloud', device: 'Chrome', since: NOW }] });
    const local = recent({ dir: '/work/other', name: 'other', repo: null });

    const rows = homeRows({ recents: [local], projects: [idle, busy], now: NOW });

    expect(rows.map((row) => row.name)).toEqual(['other', 'busy', 'idle']);
  });

  it('signed out is just the recents', () => {
    const rows = homeRows({ recents: [recent()], projects: null, now: NOW });

    expect(rows).toEqual([expect.objectContaining({ dir: '/work/shop', projectId: null, lines: [] })]);
  });
});
