import { describe, expect, it } from 'vitest';
import { depCache, depKeyOf, evictionsOf, releasedOnDelete, restoredOrFresh, type DepStore } from './depcache';

describe('the dependency cache connection', () => {
  it('closes when another page deletes the database, so the delete is not blocked', () => {
    let closed = false;
    const db = { close: () => void (closed = true), onversionchange: null as (() => void) | null };

    releasedOnDelete(db);
    db.onversionchange?.();

    expect(closed).toBe(true);
  });
});

const lock = (packages: object) => JSON.stringify({ lockfileVersion: 3, packages });
const PLAIN = lock({ '': { name: 'a' }, 'node_modules/vite': { version: '7.0.0' } });

function memory(initial: Record<string, Uint8Array> = {}) {
  const items = new Map(Object.entries(initial));
  const store: DepStore = { get: async (key) => items.get(key) ?? null, put: async (key, bytes) => void items.set(key, bytes), drop: async (key) => void items.delete(key) };
  return { items, store };
}

describe('the dependency key', () => {
  it('is the same for the same lockfile and patches', async () => {
    expect(await depKeyOf(PLAIN, 1)).toBe(await depKeyOf(PLAIN, 1));
    expect(await depKeyOf(PLAIN, 1)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('changes with the patches version or the lockfile', async () => {
    expect(await depKeyOf(PLAIN, 1)).not.toBe(await depKeyOf(PLAIN, 2));
    expect(await depKeyOf(PLAIN, 1)).not.toBe(await depKeyOf(lock({ 'node_modules/vite': { version: '7.0.1' } }), 1));
  });

  it('is nothing without a lockfile or with packages from the repo itself', async () => {
    expect(await depKeyOf(undefined, 1)).toBeNull();
    expect(await depKeyOf('not json', 1)).toBeNull();
    expect(await depKeyOf(lock({ 'node_modules/ui': { resolved: 'packages/ui', link: true } }), 1)).toBeNull();
    expect(await depKeyOf(lock({ 'node_modules/ui': { resolved: 'file:../ui' } }), 1)).toBeNull();
  });
});

describe('the browser dependency cache', () => {
  it('evicts the least recently used snapshots first', () => {
    const entries = [
      { key: 'old', size: 40, usedAt: 1 },
      { key: 'new', size: 40, usedAt: 3 },
      { key: 'mid', size: 40, usedAt: 2 }
    ];

    expect(evictionsOf(entries, 50, 100)).toEqual(['old', 'mid']);
    expect(evictionsOf(entries, 0, 200)).toEqual([]);
  });

  it('restores a kept snapshot and keeps a saved one', async () => {
    const { items, store } = memory({ k: new Uint8Array([1]) });
    const cache = depCache(store);
    await cache.save('n', new Uint8Array([3]));

    expect(await cache.lookup('k')).toEqual(new Uint8Array([1]));
    expect(items.get('n')).toEqual(new Uint8Array([3]));
  });

  it('keeps a snapshot without copying it', async () => {
    const { items, store } = memory();
    const bytes = new Uint8Array([7]);
    await depCache(store).save('n', bytes);

    expect(items.get('n')).toBe(bytes);
  });

  it('counts a failing store as a miss, never as a failed open', async () => {
    const broken: DepStore = {
      get: async () => {
        throw new Error('quota');
      },
      put: async () => {
        throw new Error('quota');
      },
      drop: async () => {
        throw new Error('quota');
      }
    };
    const cache = depCache(broken);

    expect(await cache.lookup('k')).toBeNull();
    await cache.save('k', new Uint8Array([1]));
  });
});

describe('restoring from the cache', () => {
  it('drops the entry and installs fresh when the restore fails', async () => {
    const calls: string[] = [];
    await restoredOrFresh({
      restore: async () => {
        throw new Error('bad bytes');
      },
      forget: async () => void calls.push('forget'),
      install: async () => void calls.push('install'),
      log: (line) => calls.push(line)
    });
    expect(calls).toEqual(['forget', 'cached dependencies were stale, installing fresh', 'install']);
  });

  it('does not install when the restore works', async () => {
    const calls: string[] = [];
    await restoredOrFresh({ restore: async () => void calls.push('restore'), forget: async () => void calls.push('forget'), install: async () => void calls.push('install'), log: () => undefined });
    expect(calls).toEqual(['restore']);
  });
});
