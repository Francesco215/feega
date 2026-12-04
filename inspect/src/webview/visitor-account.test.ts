import { describe, expect, it } from 'vitest';
import { AccountState } from '../messages';
import { AccountVia, accountRouteOf, isGuestAccount, isViewOnly, roleOfAccount } from './visitor-account';

const HOST_ACCOUNT = { state: AccountState.SignedIn, email: 'me@x.com' };
const MEMBER = { state: AccountState.SignedIn, email: 'Ada', visitor: { role: 'editor' as const, kind: 'member' as never, url: 'https://web.test/app/settings/profile' } };
const GUEST = { state: AccountState.SignedOut, email: 'Guest', visitor: { role: 'viewer' as const, kind: 'guest' as never, url: 'https://web.test/s/abcdefghij' } };

describe('the account of a visitor', () => {
  it('goes to the web for feega.link, never to the host editor', () => {
    expect(accountRouteOf(MEMBER)).toEqual({ via: AccountVia.Web, url: 'https://web.test/app/settings/profile' });
    expect(accountRouteOf(GUEST)).toEqual({ via: AccountVia.Web, url: 'https://web.test/s/abcdefghij' });
  });

  it('a host account goes through the host', () => {
    expect(accountRouteOf(HOST_ACCOUNT)).toEqual({ via: AccountVia.Host });
  });

  it('names the role of a visitor, nothing for a host', () => {
    expect(roleOfAccount(MEMBER)).toBe('Editor');
    expect(roleOfAccount(GUEST)).toBe('Viewer');
    expect(roleOfAccount(HOST_ACCOUNT)).toBeNull();
  });

  it('a viewer sees the editor view only, an editor and the host do not', () => {
    expect(isViewOnly(GUEST)).toBe(true);
    expect(isViewOnly(MEMBER)).toBe(false);
    expect(isViewOnly(HOST_ACCOUNT)).toBe(false);
  });

  it('knows a guest', () => {
    expect(isGuestAccount(GUEST)).toBe(true);
    expect(isGuestAccount(MEMBER)).toBe(false);
  });
});
