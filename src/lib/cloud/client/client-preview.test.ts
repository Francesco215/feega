import { test } from 'vitest';
import assert from 'node:assert/strict';
import { buildPlanOf, uploadOf } from './client-preview';

const pkg = (deps: Record<string, string>) => ({ scripts: { build: 'x' }, devDependencies: deps });

test('a Vite app builds into dist', () => {
  assert.deepEqual(buildPlanOf(pkg({ vite: '5' }), {}), { command: ['npm', 'run', 'build'], outDir: 'dist' });
});

test('a SvelteKit app with adapter-static builds into build', () => {
  assert.equal(buildPlanOf(pkg({ '@sveltejs/kit': '2', '@sveltejs/adapter-static': '3', vite: '5' }), {}).outDir, 'build');
});

test('a SvelteKit app without adapter-static is refused with a reason', () => {
  assert.match(buildPlanOf(pkg({ '@sveltejs/kit': '2', vite: '5' }), {}).error as string, /adapter-static/);
});

test('a Next app exports into out only with output export', () => {
  const next = pkg({ next: '15' });
  assert.equal(buildPlanOf(next, { 'next.config.mjs': "export default { output: 'export' }" }).outDir, 'out');
  assert.match(buildPlanOf(next, { 'next.config.js': 'module.exports = {}' }).error as string, /output: 'export'/);
});

test('an app without a build script or known framework is refused', () => {
  assert.match(buildPlanOf({ dependencies: { vite: '5' } }, {}).error as string, /build script/);
  assert.match(buildPlanOf(pkg({ webpack: '5' }), {}).error as string, /Vite, SvelteKit/);
});

test('the upload drops source maps and env files and strips map comments', () => {
  const files = {
    'index.html': 'hi',
    'assets/a.js': 'x()\n//# sourceMappingURL=a.js.map',
    'assets/a.css': 'b{}\n/*# sourceMappingURL=a.css.map */',
    'assets/a.js.map': '{}',
    '.env': 'SECRET=1',
    'sub/.env.local': 'SECRET=1'
  };

  assert.deepEqual(uploadOf(files), { 'index.html': 'hi', 'assets/a.js': 'x()\n', 'assets/a.css': 'b{}\n' });
});
