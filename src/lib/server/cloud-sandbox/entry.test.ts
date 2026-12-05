import { describe, expect, it } from 'vitest';
import { fakeDb } from '$lib/server/cloud/testing/fake-db';
import { sandboxEntryPath } from './entry';

const ORG = '11111111-1111-4111-8111-111111111111';
const PROJECT = '33333333-3333-4333-8333-333333333333';
const NOW = Date.UTC(2026, 11, 5, 12, 0, 0);
const ENV = { SANDBOX_ORG_IDS: ORG, VERCEL_SANDBOX_TOKEN: 't', VERCEL_SANDBOX_TEAM_ID: 'x', VERCEL_SANDBOX_PROJECT_ID: 'y' };

const live = { id: 'sid1', team_project_id: PROJECT, status: 'live', expires_at: new Date(NOW + 3_600_000).toISOString(), last_seen_at: new Date(NOW - 10_000).toISOString() };

const run = (over: { env?: Record<string, string>; phone?: boolean; forced?: boolean; sessions?: Record<string, unknown>[]; projects?: Record<string, unknown>[] } = {}) =>
  sandboxEntryPath({
    db: fakeDb({ team_projects: over.projects ?? [{ id: PROJECT, org_id: ORG, repo: 'acme/shop' }], share_sessions: over.sessions ?? [] }),
    orgId: ORG,
    repo: 'acme/shop',
    phone: over.phone ?? false,
    forced: over.forced ?? false,
    env: over.env ?? ENV,
    nowMs: NOW
  });

describe('where the project card goes for a sandbox org', () => {
  it('goes to the live session when one exists, before the browser VM', async () => {
    expect(await run({ sessions: [live] })).toBe('/s/sid1');
  });

  it('stays on the browser VM on a desktop with no session', async () => {
    expect(await run()).toBeNull();
  });

  it('goes to the sandbox on a phone, or when asked for', async () => {
    expect(await run({ phone: true })).toBe(`/app/sandbox/${PROJECT}`);
    expect(await run({ forced: true })).toBe(`/app/sandbox/${PROJECT}`);
  });

  it('does nothing for an org that is not on the allow-list, even on a phone with a live session', async () => {
    expect(await run({ env: { ...ENV, SANDBOX_ORG_IDS: '' }, phone: true, sessions: [live] })).toBeNull();
  });

  it('does nothing for a repo that is not a Feega project yet', async () => {
    expect(await run({ projects: [], phone: true })).toBeNull();
  });
});
