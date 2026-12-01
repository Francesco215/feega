import { describe, expect, it } from 'vitest';
import { returnPathOf, loginPathFor } from './return-path';

describe('returnPathOf', () => {
  it.each([
    ['/app/cloud/open?repo=a/b', '/app/cloud/open?repo=a/b'],
    ['/app/settings/profile#x', '/app/settings/profile#x']
  ])('keeps the same-origin path %s', (raw, path) => {
    expect(returnPathOf(raw)).toBe(path);
  });

  it.each([null, '', 'onboarding', 'https://evil.com/x', '//evil.com', '/\\evil.com', '\\\\evil.com', 'javascript:alert(1)', '/\tevil', ' /app'])(
    'refuses %s',
    (raw) => {
      expect(returnPathOf(raw)).toBeNull();
    }
  );
});

describe('loginPathFor', () => {
  it('carries the page to come back to', () => {
    expect(loginPathFor(new URL('https://oh.feega.app/app/cloud/open?repo=a/b'))).toBe('/login?next=%2Fapp%2Fcloud%2Fopen%3Frepo%3Da%2Fb');
  });
});
