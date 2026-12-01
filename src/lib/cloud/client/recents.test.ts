import { test } from 'vitest';
import assert from 'node:assert/strict';
import { MAX_RECENTS, readRecents, recentsAfter, writeRecents } from './recents';

const memory = () => {
  const data: Record<string, string> = {};
  return { getItem: (k: string) => data[k] ?? null, setItem: (k: string, v: string) => (data[k] = v) };
};

const blocked = () => {
  throw new Error('blocked');
};

const broken = { getItem: blocked, setItem: blocked };

test('the opened repo goes first and is not repeated', () => {
  const before = [{ repo: 'a/one', ref: '', at: 1 }, { repo: 'b/two', ref: '', at: 2 }];
  assert.deepEqual(recentsAfter(before, { repo: 'b/two', ref: '' }, 9).map((r) => [r.repo, r.at]), [['b/two', 9], ['a/one', 1]]);
});

test('another branch of the same repo is its own recent', () => {
  assert.equal(recentsAfter([{ repo: 'a/one', ref: '', at: 1 }], { repo: 'a/one', ref: 'dev' }, 2).length, 2);
});

test('the list keeps only the newest ones', () => {
  const many = Array.from({ length: MAX_RECENTS }, (_, i) => ({ repo: `o/r${i}`, ref: '', at: i }));
  const after = recentsAfter(many, { repo: 'o/new', ref: '' }, 99);
  assert.equal(after.length, MAX_RECENTS);
  assert.equal(after[0].repo, 'o/new');
});

test('recents survive a write and a read', () => {
  const storage = memory();
  writeRecents(storage, [{ repo: 'a/one', ref: '', at: 1 }]);
  assert.deepEqual(readRecents(storage), [{ repo: 'a/one', ref: '', at: 1 }]);
});

test('blocked or corrupt storage reads as no recents and writes nothing', () => {
  assert.deepEqual(readRecents(broken), []);
  assert.doesNotThrow(() => writeRecents(broken, []));
  const storage = memory();
  storage.setItem('feega-cloud-recents', '{oops');
  assert.deepEqual(readRecents(storage), []);
});
