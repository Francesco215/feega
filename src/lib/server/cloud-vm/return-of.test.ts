import { describe, expect, it } from 'vitest';
import { returnOf } from './call';

describe('returnOf', () => {
  it('goes back to the project page the user came from', () => {
    expect(returnOf('/app/p/ada--site?ref=main')).toBe('/app/p/ada--site?ref=main');
  });

  it('goes back to the repo picker when nothing valid was asked', () => {
    expect(returnOf(null)).toBe('/app/p/new');
    expect(returnOf('/app/settings/profile')).toBe('/app/p/new');
    expect(returnOf('https://evil.example/app/p/x')).toBe('/app/p/new');
  });

  it('turns an old review link kept in a pending sign-in into its project page', () => {
    expect(returnOf('/app/cloud/open?repo=a/b&ref=dev')).toBe('/app/p/a--b?ref=dev');
  });
});

describe('returnOf for the GitHub account page', () => {
  it('goes back to the GitHub settings the user connected from', () => {
    expect(returnOf('/app/settings/github')).toBe('/app/settings/github');
  });
});
