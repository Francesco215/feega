import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { MIN_TAG_POSTS, tagPostCounts, thinTagPaths } from '../tags.mjs';

const DIST = resolve(import.meta.dirname, '../dist');
const BUILT = existsSync(resolve(DIST, 'sitemap-0.xml'));
const NOINDEX = /<meta name="robots" content="noindex, follow"/;

const counts = tagPostCounts();
const thin = [...counts].filter(([, n]) => n < MIN_TAG_POSTS).map(([slug]) => slug);
const solid = [...counts].filter(([, n]) => n >= MIN_TAG_POSTS).map(([slug]) => slug);

test('a tag needs three posts to be worth indexing', () => {
  assert.equal(MIN_TAG_POSTS, 3);
});

test('some tags are thin and some are not, so the rule has something to do', () => {
  assert.ok(thin.length > 0);
  assert.ok(solid.length > 0);
});

test('thin tag paths are exactly the tags with fewer posts than the minimum', () => {
  assert.deepEqual(thinTagPaths().sort(), thin.map((slug) => `/tags/${slug}/`).sort());
});

test('a thin tag page is noindex and follow, and a solid one is indexable', { skip: !BUILT }, () => {
  for (const slug of thin) {
    assert.match(readFileSync(resolve(DIST, 'tags', slug, 'index.html'), 'utf8'), NOINDEX, slug);
  }
  for (const slug of solid) {
    assert.doesNotMatch(readFileSync(resolve(DIST, 'tags', slug, 'index.html'), 'utf8'), NOINDEX, slug);
  }
});

test('the sitemap lists no thin tag page and every solid one', { skip: !BUILT }, () => {
  const sitemap = readFileSync(resolve(DIST, 'sitemap-0.xml'), 'utf8');
  for (const slug of thin) {
    assert.ok(!sitemap.includes(`<loc>https://blog.feega.app/tags/${slug}/</loc>`), slug);
  }
  for (const slug of solid) {
    assert.ok(sitemap.includes(`<loc>https://blog.feega.app/tags/${slug}/</loc>`), slug);
  }
});
