import { describe, expect, it } from 'vitest';
import { openGrant, sealGrant, type HeldGrant } from './grant-cookie';

const held: HeldGrant = {
  userId: 'u1',
  grant: { token: 'ghu_1', expiresAt: 10, refreshToken: 'ghr_1', refreshExpiresAt: Infinity },
  user: { login: 'ada', avatar: 'https://a/ada.png' }
};

describe('the GitHub grant cookie', () => {
  it('opens back to the same grant for the same user, never expiring tokens included', () => {
    expect(openGrant(sealGrant(held, 's'), 's', 'u1')).toEqual(held);
  });

  it('hides the tokens from whoever reads the cookie', () => {
    expect(sealGrant(held, 's')).not.toContain('ghu_1');
  });

  it('opens nothing for another user, another secret, or an edited cookie', () => {
    const sealed = sealGrant(held, 's');
    const edited = `${sealed.slice(0, -2)}${sealed.endsWith('A') ? 'B' : 'A'}`;

    expect(openGrant(sealed, 's', 'u2')).toBeNull();
    expect(openGrant(sealed, 'other', 'u1')).toBeNull();
    expect(openGrant(edited, 's', 'u1')).toBeNull();
    expect(openGrant(undefined, 's', 'u1')).toBeNull();
  });
});
