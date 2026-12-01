import { test } from 'vitest';
import assert from 'node:assert/strict';
import { PrefixKept, sveltekitInVm, sveltekitOutOfVm } from './sveltekit';

const text = (s: string) => new TextEncoder().encode(s);

test('a SvelteKit app is served under the preview prefix of its port', () => {
  const files = sveltekitInVm({ 'svelte.config.js': text('export default { kit: {} }'), 'src/app.html': text('<html>') });

  assert.equal(files.prefix, PrefixKept.Yes);
  assert.deepEqual(new TextDecoder().decode(files.files['svelte.config.vm-base.js']), 'export default { kit: {} }');
  assert.match(new TextDecoder().decode(files.files['svelte.config.js']), /import config from '\.\/svelte\.config\.vm-base\.js'/);
  assert.match(new TextDecoder().decode(files.files['svelte.config.js']), /base: `\/preview\/\$\{process\.env\.PORT\}`/);
});

test('any other app is mounted as it is', () => {
  const original = { 'vite.config.js': text('x') };

  assert.deepEqual(sveltekitInVm(original), { files: original, prefix: PrefixKept.No });
});

test('the exported files carry the user config back under its own name', () => {
  const inVm = sveltekitInVm({ 'svelte.config.js': text('export default { kit: { x: 1 } }') }).files;

  assert.deepEqual(sveltekitOutOfVm(inVm), { 'svelte.config.js': text('export default { kit: { x: 1 } }') });
  assert.deepEqual(sveltekitOutOfVm({ 'a.js': text('a') }), { 'a.js': text('a') });
});
