import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { previewStore, previewTokenOf, tokenExpiry } from './previews.mjs';

const SECRET = 's';
const DAY_MS = 86400000;
const html = Buffer.from('<p>hi</p>').toString('base64');

test('a token opens only its own preview and only until it expires', () => {
  const token = previewTokenOf('p1', 1000, SECRET);

  assert.equal(tokenExpiry('p1', token, SECRET, 999), 1000);
  assert.equal(tokenExpiry('p1', token, SECRET, 1001), null);
  assert.equal(tokenExpiry('p2', token, SECRET, 999), null);
  assert.equal(tokenExpiry('p1', `${token}x`, SECRET, 999), null);
  assert.equal(tokenExpiry('p1', token, 'other', 999), null);
  assert.equal(tokenExpiry('p1', 'garbage', SECRET, 999), null);
});

test('a stored preview serves its files, never outside its folder, and is gone once revoked', async () => {
  const store = previewStore(await mkdtemp(join(tmpdir(), 'feega-previews-')));
  const { id, expiresAt } = await store.save({ owner: 'ada', repo: 'ada/app', days: 7, files: { 'index.html': html } }, 0);

  assert.equal(expiresAt, 7 * DAY_MS);
  assert.equal(String(await store.file(id, 'index.html')), '<p>hi</p>');
  assert.equal(await store.file(id, '../meta.json'), null);
  assert.equal(await store.file(id, 'missing.js'), null);
  assert.equal(await store.revoke(id, 'eve'), false);
  assert.equal(await store.revoke(id, 'ada'), true);
  assert.equal(await store.file(id, 'index.html'), null);
});

test('only 1, 7 or 30 days are accepted, and source maps or env files never land', async () => {
  const store = previewStore(await mkdtemp(join(tmpdir(), 'feega-previews-')));
  await assert.rejects(store.save({ owner: 'ada', repo: 'a/b', days: 365, files: { 'index.html': html } }));

  const { id } = await store.save({ owner: 'ada', repo: 'a/b', days: 1, files: { 'index.html': html, 'a.js.map': html, '.env': html } });
  assert.equal(await store.file(id, 'a.js.map'), null);
  assert.equal(await store.file(id, '.env'), null);
});
