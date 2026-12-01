import { test } from 'node:test';
import assert from 'node:assert/strict';
import { framedPreviewOf } from './preview-url.js';

test('the editor frame opens the preview without the kernel token iOS Safari cannot follow', () => {
  assert.equal(framedPreviewOf('http://localhost:4810/preview/4000/?__vv_kernel=6f1h2q'), 'http://localhost:4810/preview/4000/');
});

test('the editor frame keeps the preview path relative when Vivari names it relative', () => {
  assert.equal(framedPreviewOf('/preview/4000/?__vv_kernel=6f1h2q'), '/preview/4000/');
});

test('the editor frame keeps the app query beside the kernel token', () => {
  assert.equal(framedPreviewOf('http://localhost:4810/preview/4000/a?x=1&__vv_kernel=k&y=2'), 'http://localhost:4810/preview/4000/a?x=1&y=2');
});
