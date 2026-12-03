import { describe, expect, it } from 'vitest';
import { parsePresence, parseSeen } from './validate';

describe('parseSeen', () => {
  it('accepts a minimal project and lowercases the repo', () => {
    expect(parseSeen({ name: ' shop ', repo: 'Acme/Shop' })).toEqual({ name: 'shop', framework: null, repo: 'acme/shop', branch: null });
  });

  it.each([
    ['no name', {}],
    ['empty name', { name: '  ' }],
    ['long name', { name: 'x'.repeat(201) }],
    ['repo that is a path', { name: 'a', repo: '/Users/ada/shop' }],
    ['repo without owner', { name: 'a', repo: 'shop' }],
    ['non-string branch', { name: 'a', branch: 3 }]
  ])('rejects %s', (_label, body) => {
    expect(parseSeen(body)).toBeNull();
  });
});

describe('parsePresence', () => {
  it('defaults edited to false and device to null', () => {
    expect(parsePresence({ surface: 'cloud' })).toEqual({ surface: 'cloud', device: null, edited: false });
  });

  it.each([
    ['unknown surface', { surface: 'phone' }],
    ['missing surface', {}],
    ['long device', { surface: 'local', device: 'x'.repeat(121) }],
    ['non-boolean edited', { surface: 'local', edited: 'yes' }]
  ])('rejects %s', (_label, body) => {
    expect(parsePresence(body)).toBeNull();
  });
});
