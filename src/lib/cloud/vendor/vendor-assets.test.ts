import { test } from 'vitest';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { VENDOR_ASSETS, Need, vendorPathsIn } from './vendor-assets';

const RUNTIME_ASSETS = 'node_modules/@vivari/core/dist/assets';
const SERVED_VENDOR = 'static/vendor';

const kernelWorker = () => readFileSync(join(RUNTIME_ASSETS, readdirSync(RUNTIME_ASSETS).find((name) => name.startsWith('kernel-worker-')) as string), 'utf-8');

test('vendorPathsIn lists the vendor files a worker names as string constants', () => {
  const source = 'const A = "vendor/pnpm-pack.bin";\nconst B = "vendor/depcache/index.json";\nvendorUrl("vendor/pyodide/");';

  assert.deepEqual(vendorPathsIn(source), ['vendor/depcache/index.json', 'vendor/pnpm-pack.bin', 'vendor/pyodide/']);
});

test('every vendor asset the Vivari runtime can request is classified', () => {
  const unclassified = vendorPathsIn(kernelWorker()).filter((path) => !(path in VENDOR_ASSETS));

  assert.deepEqual(unclassified, []);
});

test('every vendor asset the table lists is still requested by the runtime', () => {
  const requested = new Set(vendorPathsIn(kernelWorker()));

  assert.deepEqual(
    Object.keys(VENDOR_ASSETS).filter((path) => !requested.has(path)),
    []
  );
});

test('every package manager the runtime lazy-loads is shipped', () => {
  const missing = Object.entries(VENDOR_ASSETS)
    .filter(([, need]) => need === Need.PackageManager)
    .map(([path]) => path)
    .filter((path) => !existsSync(join('static', path)));

  assert.deepEqual(missing, [], `not in ${SERVED_VENDOR}`);
});
