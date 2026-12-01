import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editingOf, othersOf, selectionOf } from './presence.js';

const room = {
  kind: 'peers',
  self: 'b',
  peers: [
    { userId: 'a', name: 'ada', role: 'editor', selection: 'src/Button.svelte:12:3' },
    { userId: 'b', name: 'bob', role: 'editor' }
  ]
};

test('a selection travels as file:line:col, and no selection as null', () => {
  assert.equal(selectionOf({ file: 'src/App.jsx', line: 4, col: 2 }), 'src/App.jsx:4:2');
  assert.equal(selectionOf(null), null);
});

test('the editor is told only about the others', () => {
  assert.deepEqual(othersOf(room).map((p) => p.name), ['ada']);
});

test('the header says what each other person is editing', () => {
  assert.deepEqual(editingOf(room), ['ada is editing Button.svelte:12']);
});

test('someone with nothing selected is just in the room', () => {
  assert.deepEqual(editingOf({ ...room, peers: [{ userId: 'a', name: 'ada' }, room.peers[1]] }), ['ada is here']);
});
