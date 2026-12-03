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

test('a lockfile with rolldown but without its wasm binding is dropped, since npm would install no binding the VM can run', () => {
  const pinned = lock({ 'node_modules/rolldown': { version: '1.2.2' }, 'node_modules/@rolldown/binding-linux-x64-gnu': { version: '1.2.2' } });

  assert.equal(vmLockfile(pinned), null);
});

test('a lockfile that pins the wasm binding is kept', () => {
  const pinned = lock({ 'node_modules/rolldown': { version: '1.2.2' }, 'node_modules/@rolldown/binding-wasm32-wasi': { version: '1.2.2' } });

  assert.notEqual(vmLockfile(pinned), null);
});
