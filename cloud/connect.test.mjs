import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codeOf, roomOfCode, secretOf } from './connect.mjs';

const NOW = 1_000_000;
const HOUR_MS = 60 * 60 * 1000;
const room = { repo: 'ada/site', ref: 'main' };

test('a connect code opens the room it was issued for', () => {
  assert.deepEqual(roomOfCode(codeOf(room, 's', NOW), 's', NOW), room);
});

test('a code signed with another secret, edited or expired opens nothing', () => {
  const code = codeOf(room, 's', NOW);
  const [, sign] = code.split('.');
  const forged = `${Buffer.from(JSON.stringify({ repo: 'eve/x', ref: 'main', exp: NOW * 2 })).toString('base64url')}.${sign}`;

  assert.equal(roomOfCode(code, 'other', NOW), null);
  assert.equal(roomOfCode(forged, 's', NOW), null);
  assert.equal(roomOfCode(code, 's', NOW + HOUR_MS), null);
  assert.equal(roomOfCode('junk', 's', NOW), null);
});

test('without FEEGA_CLOUD_SECRET the server signs with a dev secret', () => {
  assert.equal(secretOf({ FEEGA_CLOUD_SECRET: 'prod' }), 'prod');
  assert.ok(secretOf({}));
});
