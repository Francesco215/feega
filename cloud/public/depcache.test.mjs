import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CacheSource, depCache, depKeyOf, evictionsOf } from './depcache.js';

const lock = (packages) => JSON.stringify({ lockfileVersion: 3, packages });
const PLAIN = lock({ '': { name: 'a' }, 'node_modules/vite': { version: '7.0.0' } });

test('the same lockfile and patches give the same key', async () => {
  assert.equal(await depKeyOf(PLAIN, 1), await depKeyOf(PLAIN, 1));
  assert.match(await depKeyOf(PLAIN, 1), /^[0-9a-f]{64}$/);
});

test('a new patches version or lockfile gives a new key', async () => {
  assert.notEqual(await depKeyOf(PLAIN, 1), await depKeyOf(PLAIN, 2));
  assert.notEqual(await depKeyOf(PLAIN, 1), await depKeyOf(lock({ 'node_modules/vite': { version: '7.0.1' } }), 1));
});

test('without a lockfile, or with packages from the repo itself, nothing is cached', async () => {
  assert.equal(await depKeyOf(undefined, 1), null);
  assert.equal(await depKeyOf('not json', 1), null);
  assert.equal(await depKeyOf(lock({ 'node_modules/ui': { resolved: 'packages/ui', link: true } }), 1), null);
  assert.equal(await depKeyOf(lock({ 'node_modules/ui': { resolved: 'file:../ui' } }), 1), null);
});

test('the least recently used snapshots go first to make room', () => {
  const entries = [
    { key: 'old', size: 40, usedAt: 1 },
    { key: 'new', size: 40, usedAt: 3 },
    { key: 'mid', size: 40, usedAt: 2 }
  ];

  assert.deepEqual(evictionsOf(entries, 50, 100), ['old', 'mid']);
  assert.deepEqual(evictionsOf(entries, 0, 200), []);
});

function memory(initial = {}) {
  const items = new Map(Object.entries(initial));
  return { items, get: async (key) => items.get(key) ?? null, put: async (key, bytes) => void items.set(key, bytes) };
}

test('a browser hit is restored without asking the server', async () => {
  const remote = { get: async () => assert.fail('asked the server'), put: async () => {} };
  const cache = depCache({ local: memory({ k: new Uint8Array([1]) }), remote });

  assert.deepEqual(await cache.lookup('k'), { bytes: new Uint8Array([1]), source: CacheSource.Browser });
});

test('a server hit is kept in the browser for next time', async () => {
  const local = memory();
  const cache = depCache({ local, remote: memory({ k: new Uint8Array([2]) }) });

  assert.deepEqual(await cache.lookup('k'), { bytes: new Uint8Array([2]), source: CacheSource.Server });
  assert.deepEqual(local.items.get('k'), new Uint8Array([2]));
});

test('a miss everywhere means installing', async () => {
  assert.equal(await depCache({ local: memory(), remote: memory() }).lookup('k'), null);
});

test('a failing store counts as a miss, never as a failed open', async () => {
  const broken = { get: async () => { throw new Error('quota'); }, put: async () => { throw new Error('quota'); } };
  const cache = depCache({ local: broken, remote: broken });

  assert.equal(await cache.lookup('k'), null);
  await cache.save('k', new Uint8Array([1]));
});

test('a saved snapshot goes to the browser and the server', async () => {
  const local = memory();
  const remote = memory();

  await depCache({ local, remote }).save('k', new Uint8Array([3]));

  assert.deepEqual(local.items.get('k'), new Uint8Array([3]));
  assert.deepEqual(remote.items.get('k'), new Uint8Array([3]));
});
