import { describe, expect, it } from 'vitest';
import { EARLY_NOTICE, markNoticeSeen, noticeSeen } from './early-notice';

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe('the early development notice', () => {
  it('shows the first time and not again once dismissed', () => {
    const storage = memory();

    expect(noticeSeen(storage)).toBe(false);
    markNoticeSeen(storage);
    expect(noticeSeen(storage)).toBe(true);
  });

  it('shows every time when storage is blocked, without throwing', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      }
    };

    expect(noticeSeen(blocked)).toBe(false);
    expect(() => markNoticeSeen(blocked)).not.toThrow();
    expect(noticeSeen(null)).toBe(false);
  });

  it('says it is early, unstable and for some apps, and points to the computer', () => {
    expect(EARLY_NOTICE.body).toMatch(/unstable/);
    expect(EARLY_NOTICE.body).toMatch(/only some apps/);
    expect(EARLY_NOTICE.body).toMatch(/Live link/);
    expect(EARLY_NOTICE.body).not.toContain(';');
  });
});
