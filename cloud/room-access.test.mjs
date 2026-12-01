import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { WebSocket } from 'ws';
import { attachRooms, handlerOf } from './server.mjs';
import { cookieOf, sessionStore } from './sessions.mjs';

const ENV = { GITHUB_APP_CLIENT_ID: 'abc', GITHUB_APP_CLIENT_SECRET: 'shh', GITHUB_APP_SLUG: 'feega-cloud' };
const READABLE = { gho_ada: ['ada/site', 'ada/public'], gho_bob: ['ada/public'] };

function gitHubOf() {
  const calls = [];
  const send = async (url, init = {}) => {
    calls.push(url);
    const token = (init.headers?.authorization ?? '').replace('Bearer ', '');
    const repo = new URL(url).pathname.replace('/repos/', '');
    return READABLE[token]?.includes(repo) ? Response.json({ full_name: repo }) : new Response('{"message":"Not Found"}', { status: 404 });
  };

  return { calls, send };
}

async function cloudOf() {
  const sessions = sessionStore();
  const github = gitHubOf();
  const server = createServer(handlerOf({ env: ENV, send: github.send, sessions }));
  attachRooms(server, { sessions, env: ENV, send: github.send });
  await new Promise((resolve) => server.listen(0, resolve));
  const host = `localhost:${server.address().port}`;
  const cookieAs = (token) => cookieOf(sessions.start({ grant: { token, expiresAt: Infinity }, user: { login: token.slice(4) } })).split(';')[0];

  return { host, github, cookieAs, close: () => server.close() };
}

function answerOf(socket) {
  return new Promise((resolve) => {
    socket.once('message', (data) => resolve(JSON.parse(String(data))));
    socket.once('error', () => resolve({ kind: 'error' }));
  });
}

async function joinAs(cloud, repo, cookie) {
  const headers = cookie ? { cookie } : {};
  const socket = new WebSocket(`ws://${cloud.host}/room?${new URLSearchParams({ repo, ref: 'main' })}`, { headers });
  const answer = await answerOf(socket);
  socket.close();
  return answer;
}

test('a member who can read the repo joins its room', async () => {
  const cloud = await cloudOf();

  assert.equal((await joinAs(cloud, 'ada/site', cloud.cookieAs('gho_ada'))).kind, 'peers');

  cloud.close();
});

test('a signed-in user who cannot read the repo is refused', async () => {
  const cloud = await cloudOf();

  assert.deepEqual(await joinAs(cloud, 'ada/site', cloud.cookieAs('gho_bob')), { kind: 'refused', reason: 'no-access', message: 'your GitHub account cannot read this repo' });

  cloud.close();
});

test('a guest is refused from the room of a private repo', async () => {
  const cloud = await cloudOf();

  assert.deepEqual(await joinAs(cloud, 'ada/site'), { kind: 'refused', reason: 'sign-in', message: 'sign in to join this session' });

  cloud.close();
});

test('a guest is refused from the room of a public repo but still opens it fresh', async () => {
  const cloud = await cloudOf();

  assert.equal((await joinAs(cloud, 'ada/public')).reason, 'sign-in');
  assert.equal((await joinAs(cloud, 'ada/public', cloud.cookieAs('gho_bob'))).kind, 'peers');
  const fresh = await fetch(`http://${cloud.host}/api/repo?repo=ada/public&ref=main`);
  assert.notEqual(fresh.status, 401);
  assert.notEqual(fresh.status, 403);

  cloud.close();
});

test('the access verdict is asked to GitHub once per session and repo', async () => {
  const cloud = await cloudOf();
  const cookie = cloud.cookieAs('gho_ada');

  await joinAs(cloud, 'ada/site', cookie);
  await joinAs(cloud, 'ada/site', cookie);

  assert.equal(cloud.github.calls.filter((url) => url.endsWith('/repos/ada/site')).length, 1);
  cloud.close();
});

test('a connect code is issued only to a session that can read the repo', async () => {
  const cloud = await cloudOf();
  const codeAs = (cookie) => fetch(`http://${cloud.host}/api/connect?repo=ada/site&ref=main`, { headers: cookie ? { cookie } : {} });

  assert.equal((await codeAs()).status, 401);
  assert.equal((await codeAs(cloud.cookieAs('gho_bob'))).status, 403);
  const allowed = await codeAs(cloud.cookieAs('gho_ada'));
  assert.equal(allowed.status, 200);
  assert.ok((await allowed.json()).code);

  cloud.close();
});
