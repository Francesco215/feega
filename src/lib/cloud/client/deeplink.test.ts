import { test } from 'vitest';
import assert from 'node:assert/strict';
import { deepLinkOf } from './deeplink';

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
