import { describe, expect, it } from 'vitest';
import { accountOfSession, nextHop, shareIdOf } from './relay-e2e-lib.mjs';

const SESSION = { access_token: 'a', refresh_token: 'r', expires_at: 99, user: { id: 'u1', email: 't@dazero.co' } };

describe('relay e2e helpers', () => {
  it('stores the session in the shape the CLI reads', () => {
    expect(accountOfSession(SESSION)).toEqual(SESSION);
  });

  it('refuses a session without a refresh token', () => {
    expect(() => accountOfSession({ ...SESSION, refresh_token: '' })).toThrow();
  });

  it('reads the share id from the share url', () => {
    expect(shareIdOf('https://abc123.feega.link')).toBe('abc123');
  });

  it('follows a relative redirect on the same host', () => {
    expect(nextHop('https://oh.feega.app/s/x', '/y')).toBe('https://oh.feega.app/y');
  });
});
