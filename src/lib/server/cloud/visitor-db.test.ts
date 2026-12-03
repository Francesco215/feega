import { describe, expect, it, vi } from 'vitest';

vi.mock('$env/dynamic/private', () => ({ env: {} }));

import { fakeDb } from './testing/fake-db';
import { visitorSession } from './visitor-db';

const SID = 'abcdefghij';
const members = [{ org_id: 'org-1', user_id: 'ada', role: 'viewer' }];

const row = (visibility: string) => ({ id: SID, org_id: 'org-1', host_user_id: 'host-1', visitor_role: 'viewer', visibility });

describe('visitorSession', () => {
  it('refuses a stranger on a collaborators-only session', async () => {
    const db = fakeDb({ share_sessions: [row('org')], orgs_members: members });

    expect(await visitorSession(db, SID, 'stranger')).toBeNull();
  });

  it('serves a member of the host org on a collaborators-only session', async () => {
    const db = fakeDb({ share_sessions: [row('org')], orgs_members: members });

    expect(await visitorSession(db, SID, 'ada')).toMatchObject({ id: SID });
  });

  it('serves a stranger on a link session', async () => {
    const db = fakeDb({ share_sessions: [row('link')], orgs_members: members });

    expect(await visitorSession(db, SID, 'stranger')).toMatchObject({ id: SID });
  });
});
