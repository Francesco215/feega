import { test } from 'vitest';
import assert from 'node:assert/strict';
import { DEEP_LINK_PATH, deepLinkOf } from './deeplink';

test('a review link names the repo, the branch, the room and the page', () => {
  assert.deepEqual(deepLinkOf(DEEP_LINK_PATH, '?repo=ada/site&ref=feat/x&room=r1&path=/pricing'), { repo: 'ada/site', ref: 'feat/x', room: 'r1', path: '/pricing' });
});

test('a review link without a room or page opens the branch fresh', () => {
  assert.deepEqual(deepLinkOf(DEEP_LINK_PATH, '?repo=ada/site&ref=main'), { repo: 'ada/site', ref: 'main', room: '', path: '' });
});

test('a review link without a valid repo, or another page, is no review link', () => {
  assert.equal(deepLinkOf(DEEP_LINK_PATH, '?repo=nope&ref=main'), null);
  assert.equal(deepLinkOf('/', '?repo=ada/site&ref=main'), null);
});

test('a review link opens under the web app Cloud page', () => {
  assert.equal(DEEP_LINK_PATH, '/app/cloud/open');
});
