import { describe, expect, it } from 'vitest';
import { ago } from './brand';

const MINUTE_MS = 60_000;

describe('ago', () => {
  it('says nothing for an unknown time', () => {
    expect(ago(0)).toBe('');
  });

  it('rounds down to the largest unit', () => {
    expect(ago(Date.now() - 10_000)).toBe('just now');
    expect(ago(Date.now() - 5 * MINUTE_MS)).toBe('5m ago');
    expect(ago(Date.now() - 3 * 60 * MINUTE_MS)).toBe('3h ago');
    expect(ago(Date.now() - 2 * 24 * 60 * MINUTE_MS)).toBe('2d ago');
  });
});
