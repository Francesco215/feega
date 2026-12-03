import { describe, expect, it } from 'vitest';
import { agoAt } from './ago';

const MINUTE_MS = 60_000;
const NOW = Date.parse('2026-12-03T12:00:00Z');

describe('agoAt', () => {
  it('says nothing for an unknown time', () => {
    expect(agoAt(0, NOW)).toBe('');
  });

  it('rounds down to the largest unit', () => {
    expect(agoAt(NOW - 10_000, NOW)).toBe('just now');
    expect(agoAt(NOW - 5 * MINUTE_MS, NOW)).toBe('5m ago');
    expect(agoAt(NOW - 120 * MINUTE_MS, NOW)).toBe('2h ago');
    expect(agoAt(NOW - 2 * 24 * 60 * MINUTE_MS, NOW)).toBe('2d ago');
  });
});
