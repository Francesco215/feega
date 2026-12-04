import { test } from 'vitest';
import assert from 'node:assert/strict';
import { deepLinkOf, projectAddressOf } from './deeplink';

test('an opened repo gets the project address a reload opens again', () => {
  const [path, search] = projectAddressOf('ada/site', 'feat/x').split('?');

  assert.equal(path, '/app/p/ada--site');
  assert.deepEqual(deepLinkOf(path, `?${search}`), { repo: 'ada/site', ref: 'feat/x', room: '', path: '' });
});

test('the default branch leaves the address without a ref', () => {
  assert.equal(projectAddressOf('ada/site', ''), '/app/p/ada--site');
});

test('a project page names the repo, and the branch, the room and the page from its query', () => {
  assert.deepEqual(deepLinkOf('/app/p/ada--site', '?ref=feat/x&room=r1&path=/pricing'), { repo: 'ada/site', ref: 'feat/x', room: 'r1', path: '/pricing' });
});

test('a project page without a room or page opens the branch fresh', () => {
  assert.deepEqual(deepLinkOf('/app/p/ada--site', '?ref=main'), { repo: 'ada/site', ref: 'main', room: '', path: '' });
  assert.deepEqual(deepLinkOf('/app/p/ada--site', ''), { repo: 'ada/site', ref: '', room: '', path: '' });
});

test('the repo picker, a slug without a repo, or another page, is no project page', () => {
  assert.equal(deepLinkOf('/app/p/new', ''), null);
  assert.equal(deepLinkOf('/app/p/nope', ''), null);
  assert.equal(deepLinkOf('/', '?repo=ada/site&ref=main'), null);
});
