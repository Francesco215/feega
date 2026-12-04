import { test } from 'vitest';
import assert from 'node:assert/strict';
import { homeShown } from './cloud-matrix-home.mjs';

test('the home text of a known repo is found in the app frame', () => {
  assert.equal(homeShown('bradtraversy/vue-crash-2024', 'Become a Vue Dev\nFind the Vue job'), true);
});

test('the router 404 is not the home of a known repo', () => {
  assert.equal(homeShown('bradtraversy/vue-crash-2024', '404 Not Found'), false);
});

test('a repo without an expected text is not judged', () => {
  assert.equal(homeShown('someone/else', '404 Not Found'), null);
});
