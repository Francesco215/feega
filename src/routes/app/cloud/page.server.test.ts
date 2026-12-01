import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isRedirect } from '@sveltejs/kit';
import { CloudAccess } from '$lib/cloud/access';

const invites = vi.hoisted(() => ({ value: 'guest@feega.app, other@feega.app' as string | undefined }));

vi.mock('$env/dynamic/private', () => ({
  env: {
    get CLOUD_INVITES() {
      return invites.value;
    }
  }
}));

const { load } = await import('./+page.server');

const run = (user: { email: string } | null) => (load as any)({ url: new URL('https://oh.feega.app/app/cloud/open?repo=a/b'), locals: { safeGetSession: async () => ({ session: user ? {} : null, user }) } });

beforeEach(() => {
  invites.value = 'guest@feega.app, other@feega.app';
});

describe('cloud page', () => {
  it('opens Feega Cloud to an invited user', async () => {
    const data = await run({ email: 'Other@Feega.app' });

    expect(data.access).toBe(CloudAccess.Granted);
  });

  it('shows the invite-only page to a signed-in user without an invite', async () => {
    const data = await run({ email: 'someone@else.com' });

    expect(data.access).toBe(CloudAccess.InviteOnly);
  });

  it('invites no one when the allowlist is not set', async () => {
    invites.value = undefined;

    const data = await run({ email: 'guest@feega.app' });

    expect(data.access).toBe(CloudAccess.InviteOnly);
  });

  it('sends a signed-out visitor to login and back', async () => {
    const error = await run(null).catch((e: unknown) => e);

    expect(isRedirect(error)).toBe(true);
    expect((error as { location: string }).location).toBe('/login?next=%2Fapp%2Fcloud%2Fopen%3Frepo%3Da%2Fb');
  });
});
