import { describe, expect, it } from 'vitest';
import { Entry, clearTrail, entryFor, grantRetry, leaveTrail, settled, takeStaleTrail } from './crash-trail';

function memory(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => void items.set(key, value), removeItem: (key: string) => void items.delete(key) };
}

const trail = { stage: 'starting Feega', repo: 'ada/site', at: 1000, assetVersion: 'v1', attempt: 1 };

describe('the trail a boot leaves behind', () => {
  it('is stale when the page never cleared it', () => {
    const mem = memory();
    leaveTrail(mem, trail);

    expect(takeStaleTrail(mem)).toEqual(trail);
  });

  it('is taken once', () => {
    const mem = memory();
    leaveTrail(mem, trail);
    takeStaleTrail(mem);

    expect(takeStaleTrail(mem)).toBeNull();
  });

  it('keeps only the last stage', () => {
    const mem = memory();
    leaveTrail(mem, { ...trail, stage: 'installing dependencies' });
    leaveTrail(mem, trail);

    expect(takeStaleTrail(mem)?.stage).toBe('starting Feega');
  });

  it('is gone once the page left on purpose', () => {
    const mem = memory();
    leaveTrail(mem, trail);
    clearTrail(mem);

    expect(takeStaleTrail(mem)).toBeNull();
  });

  it('is ignored when the storage holds garbage', () => {
    expect(takeStaleTrail(memory({ 'feega-cloud-trail': '{nope' }))).toBeNull();
    expect(takeStaleTrail(memory({ 'feega-cloud-trail': '{"stage":1}' }))).toBeNull();
  });

  it('never throws when the storage is blocked', () => {
    const denied = () => {
      throw new Error('denied');
    };
    const blocked = { getItem: denied, setItem: denied, removeItem: denied };

    expect(() => leaveTrail(blocked, trail)).not.toThrow();
    expect(takeStaleTrail(blocked)).toBeNull();
    expect(entryFor(blocked, 'ada/site')).toBe(Entry.Boot);
  });
});

describe('what the next load does after a crash', () => {
  const crash = (mem: ReturnType<typeof memory>) => {
    leaveTrail(mem, trail);
    takeStaleTrail(mem);
  };

  it('boots when nothing crashed', () => {
    expect(entryFor(memory(), 'ada/site')).toBe(Entry.Boot);
  });

  it('explains the first crash and offers one retry', () => {
    const mem = memory();
    crash(mem);

    expect(entryFor(mem, 'ada/site')).toBe(Entry.Explain);
  });

  it('boots once after the user asked to try again', () => {
    const mem = memory();
    crash(mem);
    grantRetry(mem, 'ada/site');

    expect(entryFor(mem, 'ada/site')).toBe(Entry.Boot);
    expect(entryFor(mem, 'ada/site')).toBe(Entry.Explain);
  });

  it('explains without a retry when the retry crashed too', () => {
    const mem = memory();
    crash(mem);
    grantRetry(mem, 'ada/site');
    entryFor(mem, 'ada/site');
    crash(mem);

    expect(entryFor(mem, 'ada/site')).toBe(Entry.ExplainFinal);
  });

  it('does not carry a crash to another repository', () => {
    const mem = memory();
    crash(mem);

    expect(entryFor(mem, 'ada/other')).toBe(Entry.Boot);
  });

  it('forgets the crash once the editor stayed ready', () => {
    const mem = memory();
    crash(mem);
    grantRetry(mem, 'ada/site');
    entryFor(mem, 'ada/site');
    leaveTrail(mem, trail);
    settled(mem, 'ada/site');

    expect(takeStaleTrail(mem)).toBeNull();
    expect(entryFor(mem, 'ada/site')).toBe(Entry.Boot);
  });
});
