import { test } from 'vitest';
import assert from 'node:assert/strict';
import { changesOf, patchOf } from './patch';

const lines = (n: number) => Array.from({ length: n }, (_, i) => `line ${i + 1}`);

test('a changed line becomes one hunk with its context, removal first', () => {
  const before = lines(10);
  const after = lines(10).map((l) => (l === 'line 5' ? 'line five' : l));

  assert.equal(
    patchOf({ 'src/a.js': before.join('\n') }, { 'src/a.js': after.join('\n') }),
    ['diff --git a/src/a.js b/src/a.js', '--- a/src/a.js', '+++ b/src/a.js', '@@ -2,7 +2,7 @@', ' line 2', ' line 3', ' line 4', '-line 5', '+line five', ' line 6', ' line 7', ' line 8', ''].join('\n')
  );
});

test('unchanged files leave the patch empty', () => {
  assert.equal(patchOf({ a: 'x' }, { a: 'x' }), '');
});

test('a new file is added from /dev/null', () => {
  assert.equal(patchOf({}, { 'b.css': 'p {}' }), ['diff --git a/b.css b/b.css', 'new file mode 100644', '--- /dev/null', '+++ b/b.css', '@@ -0,0 +1,1 @@', '+p {}', ''].join('\n'));
});

test('changes name each edited or new file with its text and each removed one with null', () => {
  assert.deepEqual(changesOf({ a: 'x', b: 'y', c: 'z' }, { a: 'x', b: 'y2', d: 'w' }), { b: 'y2', c: null, d: 'w' });
});
