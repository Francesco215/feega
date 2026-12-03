import { describe, expect, it } from 'vitest';
import { frameworkIconPath } from './framework-logo';

describe('frameworkIconPath', () => {
  it('gives a path for a known framework', () => {
    expect(frameworkIconPath('sveltekit')).toBe(frameworkIconPath('svelte'));
    expect(frameworkIconPath('next')).toMatch(/^M/);
  });

  it('gives nothing for an unknown framework', () => {
    expect(frameworkIconPath('cobol')).toBeNull();
  });
});
