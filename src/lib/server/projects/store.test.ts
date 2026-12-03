import { describe, expect, it } from 'vitest';
import { fakeDb } from '$lib/server/cloud/testing/fake-db';
import { PRESENCE_WINDOW_MS } from '$lib/cloud/links';
import { beat, BeatOutcome, seenProject, Surface } from './store';

const ORG = 'org-1';
const ADA = { id: 'ada', name: 'Ada' };
const MARCO = { id: 'marco', name: 'Marco' };
const NOW = new Date('2026-12-03T10:00:00Z');
const UNIQUE = { team_projects: ['org_id', 'repo', 'created_by', 'name'], project_presence: ['project_id', 'user_id', 'surface'] };

const shop = { name: 'shop', framework: 'next', repo: 'acme/shop', branch: 'main' };
const draft = { name: 'draft', framework: 'svelte', repo: null, branch: null };

const db = () => fakeDb({}, { unique: UNIQUE });

describe('seenProject identity', () => {
  it('gives two teammates the same project for the same repo', async () => {
    const store = db();

    const first = await seenProject(store, ORG, ADA, shop, NOW);
    const second = await seenProject(store, ORG, MARCO, { ...shop, name: 'Shop app' }, NOW);

    expect(second).toBe(first);
    expect(store.tables.team_projects).toHaveLength(1);
  });

  it('keeps one project per repo across branches and bumps the branch', async () => {
    const store = db();
    const later = new Date(NOW.getTime() + 1000);

    await seenProject(store, ORG, ADA, shop, NOW);
    await seenProject(store, ORG, ADA, { ...shop, branch: 'dev' }, later);

    expect(store.tables.team_projects).toHaveLength(1);
    expect(store.tables.team_projects[0].branch).toBe('dev');
    expect(store.tables.team_projects[0].last_opened_at).toBe(later.toISOString());
  });

  it('keys a repo-less project by creator and name', async () => {
    const store = db();

    const mine = await seenProject(store, ORG, ADA, draft, NOW);
    const again = await seenProject(store, ORG, ADA, draft, NOW);
    const theirs = await seenProject(store, ORG, MARCO, draft, NOW);

    expect(again).toBe(mine);
    expect(theirs).not.toBe(mine);
    expect(store.tables.team_projects).toHaveLength(2);
  });

  it('does not merge the same repo across orgs', async () => {
    const store = db();

    const here = await seenProject(store, ORG, ADA, shop, NOW);
    const there = await seenProject(store, 'org-2', ADA, shop, NOW);

    expect(there).not.toBe(here);
  });
});

describe('beat', () => {
  async function seeded() {
    const store = db();
    const id = await seenProject(store, ORG, ADA, shop, NOW);

    return { store, id };
  }

  it('keeps one presence row per user, project and surface', async () => {
    const { store, id } = await seeded();
    const local = { surface: Surface.Local, device: 'Ada MacBook', edited: false };

    await beat(store, ORG, ADA, id, local, NOW);
    await beat(store, ORG, ADA, id, local, new Date(NOW.getTime() + 60_000));
    await beat(store, ORG, ADA, id, { surface: Surface.Cloud, device: null, edited: false }, NOW);

    expect(store.tables.project_presence).toHaveLength(2);
  });

  it('keeps since while the window holds and restarts it after a gap', async () => {
    const { store, id } = await seeded();
    const input = { surface: Surface.Local, device: 'Mac', edited: false };

    await beat(store, ORG, ADA, id, input, NOW);
    await beat(store, ORG, ADA, id, input, new Date(NOW.getTime() + PRESENCE_WINDOW_MS - 1));
    expect(store.tables.project_presence[0].since).toBe(NOW.toISOString());

    const later = new Date(NOW.getTime() + 3 * PRESENCE_WINDOW_MS);
    await beat(store, ORG, ADA, id, input, later);
    expect(store.tables.project_presence[0].since).toBe(later.toISOString());
    expect(store.tables.project_presence[0].last_seen_at).toBe(later.toISOString());
  });

  it('bumps last edited only when the beat says edited', async () => {
    const { store, id } = await seeded();

    await beat(store, ORG, ADA, id, { surface: Surface.Local, device: 'Mac', edited: false }, NOW);
    expect(store.tables.team_projects[0].last_edited_at ?? null).toBeNull();

    await beat(store, ORG, ADA, id, { surface: Surface.Local, device: 'Mac', edited: true }, NOW);
    expect(store.tables.team_projects[0].last_edited_at).toBe(NOW.toISOString());
    expect(store.tables.team_projects[0].last_edited_by).toBe('ada');
    expect(store.tables.team_projects[0].last_edited_by_name).toBe('Ada');
  });

  it('refuses a project of another org and writes nothing', async () => {
    const { store, id } = await seeded();

    const outcome = await beat(store, 'org-2', MARCO, id, { surface: Surface.Local, device: null, edited: true }, NOW);

    expect(outcome).toBe(BeatOutcome.NotFound);
    expect(store.tables.project_presence ?? []).toHaveLength(0);
  });
});
