import { test } from 'vitest';
import assert from 'node:assert/strict';
import { PrefixKept } from './sveltekit';
import { prefixOf } from './preview-base';

const text = (s: string) => new TextEncoder().encode(s);
const pkg = (deps: Record<string, string>, scripts: Record<string, string> = { dev: 'vite' }) => text(JSON.stringify({ dependencies: deps, scripts }));

test('a Vite app keeps the preview prefix: its launcher serves it under it', () => {
  assert.equal(prefixOf({ 'package.json': pkg({ vue: '^3', vite: '^5' }), 'vite.config.js': text('') }), PrefixKept.Yes);
});

test('a SvelteKit app keeps the preview prefix', () => {
  assert.equal(prefixOf({ 'package.json': pkg({ '@sveltejs/kit': '^2' }), 'svelte.config.js': text('') }), PrefixKept.Yes);
});

test('a Next app does not', () => {
  assert.equal(prefixOf({ 'package.json': pkg({ next: '^15' }, { dev: 'next dev' }) }), PrefixKept.No);
});

test('files without a plannable app do not', () => {
  assert.equal(prefixOf({ 'README.md': text('x') }), PrefixKept.No);
});
