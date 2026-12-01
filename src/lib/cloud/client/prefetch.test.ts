import { test } from 'vitest';
import assert from 'node:assert/strict';
import { prefetcher } from './prefetch';

const counting = () => {
  const calls: string[] = [];
  return { calls, load: async (key: string) => (calls.push(key), `loaded ${key}`) };
};

test('open reuses what a click already started', async () => {
  const { calls, load } = counting();
  const cache = prefetcher(load);

  cache.warm('a/b@main');
  assert.equal(await cache.take('a/b@main'), 'loaded a/b@main');
  assert.deepEqual(calls, ['a/b@main']);
});

test('another branch loads fresh', async () => {
  const { calls, load } = counting();
  const cache = prefetcher(load);

  cache.warm('a/b@main');
  await cache.take('a/b@dev');
  assert.deepEqual(calls, ['a/b@main', 'a/b@dev']);
});

test('a failed prefetch is retried on open', async () => {
  let fail = true;
  const cache = prefetcher(async (key: string) => {
    if (fail) {
      fail = false;
      throw new Error('offline');
    }
    return key;
  });

  cache.warm('a/b@main');
  await new Promise((resolve) => setTimeout(resolve));
  assert.equal(await cache.take('a/b@main'), 'a/b@main');
});
