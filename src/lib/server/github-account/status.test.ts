import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/server/cloud-vm/config', () => ({ githubApp: () => ({ clientId: 'c', secret: 's', slug: 'feega' }) }));

const connectionOf = vi.fn();
vi.mock('$lib/server/repos/github-connections', () => ({ connectionOf: (...args: unknown[]) => connectionOf(...args) }));

import { GithubState } from '$lib/github-account/status';
import { githubStatusFor } from './status';

describe('githubStatusFor', () => {
  it('reads the connection of that user with the user own client', async () => {
    connectionOf.mockResolvedValue({ githubUserId: 1, login: 'ada', avatar: '', installationIds: [3] });
    const db = {} as never;

    const status = await githubStatusFor(db, 'user-1');

    expect(connectionOf).toHaveBeenCalledWith(db, 'user-1');
    expect(status).toMatchObject({ state: GithubState.Connected, login: 'ada', manageUrl: 'https://github.com/settings/installations/3' });
  });

  it('is disconnected without a row', async () => {
    connectionOf.mockResolvedValue(null);

    expect((await githubStatusFor({} as never, 'user-1')).state).toBe(GithubState.Disconnected);
  });
});
