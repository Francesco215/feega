import { test } from 'vitest';
import assert from 'node:assert/strict';
import { startedLine } from './phase-log';

test('a phase that runs in parallel is logged as started, with its time', () => {
  assert.equal(startedLine('booting the VM', 3810), '\n[booting the VM] started +3810ms\n');
});
