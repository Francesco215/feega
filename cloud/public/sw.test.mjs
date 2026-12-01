import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const NOT_MODIFIED = 304;

async function workerScope() {
  const imported = [];
  const scope = { Response, importScripts: (...urls) => imported.push(...urls) };
  scope.self = scope;
  runInNewContext(await readFile(new URL('./sw.js', import.meta.url), 'utf8'), scope);

  return { scope, imported };
}

test('a revalidated preview answers 304 without a body instead of failing the reload', async () => {
  const { scope } = await workerScope();

  const answer = new scope.self.Response('<html>', { status: NOT_MODIFIED });

  assert.equal(answer.status, NOT_MODIFIED);
  assert.equal(answer.body, null);
});

test('every other preview answer keeps its body', async () => {
  const { scope } = await workerScope();

  assert.equal(await new scope.self.Response('<html>', { status: 200 }).text(), '<html>');
});

test('the Vivari preview worker runs behind it', async () => {
  const { imported } = await workerScope();

  assert.deepEqual(imported, ['/assets/sw.js']);
});
