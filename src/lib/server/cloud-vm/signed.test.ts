import { describe, expect, it } from 'vitest';
import { channelOf, codeOf, previewTokenOf, roomIdOf, roomOfCode, tokenExpiry } from './signed';

const NOW = 1_000_000;
const HOUR_MS = 60 * 60 * 1000;
const room = { repo: 'ada/site', ref: 'main' };

describe('connect codes', () => {
  it('open the room they were issued for', () => {
    expect(roomOfCode(codeOf(room, 's', NOW), 's', NOW)).toEqual(room);
  });

  it('open nothing when signed with another secret, edited, expired or junk', () => {
    const code = codeOf(room, 's', NOW);
    const [, sign] = code.split('.');
    const forged = `${Buffer.from(JSON.stringify({ repo: 'eve/x', ref: 'main', exp: NOW * 2 })).toString('base64url')}.${sign}`;

    expect(roomOfCode(code, 'other', NOW)).toBeNull();
    expect(roomOfCode(forged, 's', NOW)).toBeNull();
    expect(roomOfCode(code, 's', NOW + HOUR_MS)).toBeNull();
    expect(roomOfCode('junk', 's', NOW)).toBeNull();
  });
});

describe('rooms', () => {
  it('share one id per repo and ref, whatever the repo case, with HEAD as the default ref', () => {
    expect(roomIdOf('Ada/Site', '')).toBe(roomIdOf('ada/site', 'HEAD'));
    expect(roomIdOf('ada/site', 'main')).not.toBe(roomIdOf('ada/site', 'dev'));
  });

  it('get a channel name nobody can derive without the secret', () => {
    expect(channelOf('ada/site', 'main', 's')).toBe(channelOf('ADA/site', 'main', 's'));
    expect(channelOf('ada/site', 'main', 's')).not.toBe(channelOf('ada/site', 'main', 'other'));
    expect(channelOf('ada/site', 'main', 's')).not.toContain(roomIdOf('ada/site', 'main'));
  });
});

describe('preview tokens', () => {
  it('open only their own preview and only until they expire', () => {
    const token = previewTokenOf('p1', 1000, 's');

    expect(tokenExpiry('p1', token, 's', 999)).toBe(1000);
    expect(tokenExpiry('p1', token, 's', 1001)).toBeNull();
    expect(tokenExpiry('p2', token, 's', 999)).toBeNull();
    expect(tokenExpiry('p1', `${token}x`, 's', 999)).toBeNull();
    expect(tokenExpiry('p1', token, 'other', 999)).toBeNull();
    expect(tokenExpiry('p1', 'garbage', 's', 999)).toBeNull();
  });
});
