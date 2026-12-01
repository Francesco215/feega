import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shared, writesLedger } from './coedit.js';

test('source files of the app are shared, installs, builds and the VM-rewritten config are not', () => {
  assert.equal(shared('src/App.jsx'), true);
  assert.equal(shared('node_modules/react/index.js'), false);
  assert.equal(shared('.vite/deps/x.js'), false);
  assert.equal(shared('package-lock.json'), false);
  assert.equal(shared('svelte.config.js'), false);
});

test('a write is sent once, and a write that came from a peer is not sent back', () => {
  const ledger = writesLedger();

  assert.equal(ledger.isNew('src/App.jsx', 'a'), true);
  assert.equal(ledger.isNew('src/App.jsx', 'a'), false);

  ledger.took('src/App.jsx', 'b');
  assert.equal(ledger.isNew('src/App.jsx', 'b'), false);
  assert.equal(ledger.isNew('src/App.jsx', 'c'), true);
});
