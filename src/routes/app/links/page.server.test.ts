import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ service: { current: null as unknown } }));

vi.mock('$lib/server/cloud/visitor-db', () => ({ visitorDb: () => mocks.service.current }));

import { fakeDb } from '$lib/server/cloud/testing/fake-db';
import { load } from './+page.server';

const FUTURE = new Date(Date.now() + 3_600_000).toISOString();

function row(id: string, host: string) {
  return {
    id,
    org_id: 'org-1',
    project_id: 'p',
    host_user_id: host,
    project_name: id,
    visitor_role: 'viewer',
    visibility: 'link',
    status: 'live',
    started_at: '2026-12-03T10:00:00Z',
    closed_at: null,
    expires_at: FUTURE,
    snapshot_path: null
  };
}

const run = (user: { id: string } | null) =>
  (load as never as (event: unknown) => Promise<{ links: { id: string }[] }>)({
    locals: { safeGetSession: async () => ({ user }) }
  });

describe('/app load', () => {
  it('returns the links of the signed-in user only', async () => {
    mocks.service.current = fakeDb({
      share_sessions: [row('aaaaaaaaaa', 'ada'), row('bbbbbbbbbb', 'grace'), row('cccccccccc', 'grace')],
      share_members: [{ session_id: 'cccccccccc', org_id: 'org-1', user_id: 'ada', role: 'viewer', joined_at: '2026-12-03T11:00:00Z', removed_at: null }]
    });

    const { links } = await run({ id: 'ada' });

    expect(links.map((link) => link.id).sort()).toEqual(['aaaaaaaaaa', 'cccccccccc']);
  });

  it('returns nothing and reads nothing for a signed-out visitor', async () => {
    mocks.service.current = null;

    await expect(run(null)).resolves.toEqual({ links: [] });
  });
});
