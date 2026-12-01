import { test } from 'vitest';
import assert from 'node:assert/strict';
import { vmLockfile } from './lockfile';

const lock = (packages: Record<string, unknown>) => JSON.stringify({ lockfileVersion: 3, packages });

test('a native package loses its pinned tarball so the VM resolves its wasm build', () => {
  const pinned = lock({
    '': { name: 'a' },
    'node_modules/rollup': { version: '4.1.0', resolved: 'https://r/rollup-4.1.0.tgz', integrity: 'sha512-x', optionalDependencies: { '@rollup/rollup-linux-x64-gnu': '4.1.0' } },
    'node_modules/vite/node_modules/esbuild': { version: '0.21.0', resolved: 'https://r/esbuild.tgz', integrity: 'sha512-y' }
  });

  const packages = JSON.parse(vmLockfile(pinned) as string).packages;

  assert.deepEqual(packages['node_modules/rollup'], { version: '4.1.0', optionalDependencies: { '@rollup/rollup-linux-x64-gnu': '4.1.0' } });
  assert.deepEqual(packages['node_modules/vite/node_modules/esbuild'], { version: '0.21.0' });
});

test('every other package keeps its pinned tarball', () => {
  const pinned = lock({ 'node_modules/react': { version: '19.0.0', resolved: 'https://r/react.tgz', integrity: 'sha512-z' } });

  assert.deepEqual(JSON.parse(vmLockfile(pinned) as string).packages['node_modules/react'], { version: '19.0.0', resolved: 'https://r/react.tgz', integrity: 'sha512-z' });
});

test('a lockfile that is not JSON is dropped', () => {
  assert.equal(vmLockfile('<<<<<<< HEAD'), null);
});
