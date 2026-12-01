import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Verdict, accessOf } from './access.mjs';
import { cookieOf, sessionStore } from './sessions.mjs';

const ENV = { GITHUB_APP_CLIENT_ID: 'abc', GITHUB_APP_CLIENT_SECRET: 'shh' };
const REPO = 'ada/site';

function accessWith(answers) {
  const sessions = sessionStore();
  const cookie = cookieOf(sessions.start({ grant: { token: 'gho_ada', expiresAt: Infinity }, user: { login: 'ada' } })).split(';')[0];
  const queue = [...answers];
  let asked = 0;
  const send = async () => {
    asked += 1;
    return queue.shift()();
  };

  return { access: accessOf({ env: ENV, sessions, send }), cookie, asked: () => asked };
}

const ok = () => Response.json({ full_name: REPO });
const status = (code, headers = {}) => () => new Response('{}', { status: code, headers });
const offline = () => {
  throw new TypeError('fetch failed');
};

const CASES = [
  ['a readable repo is allowed', ok, Verdict.Allowed],
  ['404 is no access', status(404), Verdict.NoAccess],
  ['403 is no access', status(403), Verdict.NoAccess],
  ['a network error is unavailable', offline, Verdict.Unavailable],
  ['500 is unavailable', status(500), Verdict.Unavailable],
  ['502 is unavailable', status(502), Verdict.Unavailable],
  ['429 is unavailable', status(429), Verdict.Unavailable],
  ['403 with the rate limit spent is unavailable', status(403, { 'x-ratelimit-remaining': '0' }), Verdict.Unavailable]
];

for (const [name, answer, verdict] of CASES) {
  test(name, async () => {
    const { access, cookie } = accessWith([answer]);

    assert.equal(await access.verdictOf(cookie, REPO), verdict);
  });
}

test('no access is remembered', async () => {
  const { access, cookie, asked } = accessWith([status(404), ok]);

  await access.verdictOf(cookie, REPO);

  assert.equal(await access.verdictOf(cookie, REPO), Verdict.NoAccess);
  assert.equal(asked(), 1);
});

test('unavailable is not remembered, so a retry asks GitHub again', async () => {
  const { access, cookie, asked } = accessWith([offline, status(503), ok]);

  assert.equal(await access.verdictOf(cookie, REPO), Verdict.Unavailable);
  assert.equal(await access.verdictOf(cookie, REPO), Verdict.Unavailable);
  assert.equal(await access.verdictOf(cookie, REPO), Verdict.Allowed);
  assert.equal(asked(), 3);
});
