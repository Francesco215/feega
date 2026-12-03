import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { withLastmod } from '../lastmod.mjs';

const HOST = 'https://blog.feega.app';
const CONTENT = resolve(import.meta.dirname, '../src/content');
const stamp = (path) => withLastmod({ url: `${HOST}${path}` }).lastmod.toISOString().slice(0, 10);

const entryPaths = [
  ...readdirSync(resolve(CONTENT, 'posts')).map((f) => `/posts/${f.replace(/\.mdx?$/, '')}/`),
  ...readdirSync(resolve(CONTENT, 'usecases')).map((f) => `/use-cases/${f.replace(/\.mdx?$/, '')}/`)
];

test('a tag page carries the date of its newest post, not the build date', () => {
  assert.equal(stamp('/tags/penpot/'), '2026-11-26');
});

test('the listings carry the date of the newest entry', () => {
  const newest = entryPaths.map(stamp).sort().at(-1);
  for (const path of ['/', '/posts/', '/use-cases/', '/tags/']) {
    assert.equal(stamp(path), newest);
  }
});
