import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roomKeyOf, roomsOf } from './rooms.mjs';

const inbox = () => {
  const got = [];
  return { got, send: (message) => got.push(message), last: () => got.at(-1) };
};

test('a room is one repo on one branch, whatever the spelling', () => {
  assert.equal(roomKeyOf('Ada/Site', ''), roomKeyOf('ada/site', 'HEAD'));
  assert.notEqual(roomKeyOf('ada/site', 'main'), roomKeyOf('ada/site', 'dev'));
});

test('everyone in the room sees who is in it, with their own id', () => {
  const rooms = roomsOf();
  const [ada, bob] = [inbox(), inbox()];

  const a = rooms.join('ada/site@main', { name: 'ada', send: ada.send });
  const b = rooms.join('ada/site@main', { name: 'bob', send: bob.send });

  assert.equal(bob.last().self, b.id);
  assert.deepEqual(ada.last().peers.map((p) => p.name), ['ada', 'bob']);
  assert.equal(ada.last().self, a.id);
});

test('a selection reaches the others live', () => {
  const rooms = roomsOf();
  const [ada, bob] = [inbox(), inbox()];
  const a = rooms.join('k', { name: 'ada', send: ada.send });
  rooms.join('k', { name: 'bob', send: bob.send });

  a.select('src/App.jsx:12:4');

  assert.deepEqual(bob.last().peers.find((p) => p.name === 'ada'), { userId: a.id, name: 'ada', role: 'editor', selection: 'src/App.jsx:12:4' });
});

test('a file write goes to the others, never back to its writer', () => {
  const rooms = roomsOf();
  const [ada, bob] = [inbox(), inbox()];
  const a = rooms.join('k', { name: 'ada', send: ada.send });
  rooms.join('k', { name: 'bob', send: bob.send });
  const seenByAda = ada.got.length;

  a.write('src/App.jsx', '<h1>hi</h1>');

  assert.deepEqual(bob.last(), { kind: 'write', from: 'ada', path: 'src/App.jsx', content: '<h1>hi</h1>' });
  assert.equal(ada.got.length, seenByAda);
});

test('leaving tells the others, and other rooms hear nothing', () => {
  const rooms = roomsOf();
  const [ada, bob, eve] = [inbox(), inbox(), inbox()];
  const a = rooms.join('k', { name: 'ada', send: ada.send });
  rooms.join('k', { name: 'bob', send: bob.send });
  rooms.join('other', { name: 'eve', send: eve.send });

  a.leave();

  assert.deepEqual(bob.last().peers.map((p) => p.name), ['bob']);
  assert.equal(eve.got.length, 1);
});
