import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { WebSocket } from 'ws';
import { createServer } from 'node:http';
import { attachRooms, handlerOf } from './server.mjs';
import { cookieOf, sessionStore } from './sessions.mjs';
import { roomIdOf } from './rooms.mjs';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const OAUTH_ENV = { GITHUB_APP_CLIENT_ID: 'abc', GITHUB_APP_CLIENT_SECRET: 'shh', GITHUB_APP_SLUG: 'feega-cloud' };
const INSTALL_URL = 'https://github.com/apps/feega-cloud/installations/new';

function tarOf(files) {
  const blocks = Object.entries(files).flatMap(([path, text]) => {
    const header = Buffer.alloc(512);
    header.write(path, 0);
    header.write(text.length.toString(8).padStart(11, '0'), 124);
    header.write('0', 156);
    const data = Buffer.alloc(Math.ceil(text.length / 512) * 512);
    data.write(text);
    return [header, data];
  });

  return gzipSync(Buffer.concat([...blocks, Buffer.alloc(1024)]));
}

function gitHubMock({ installations = [{ id: 7 }], refused = false } = {}) {
  const calls = [];
  const send = async (url, init = {}) => {
    const key = `${init.method ?? 'GET'} ${url}`;
    calls.push({ key, headers: init.headers ?? {}, body: init.body });
    if (key.includes('login/oauth/access_token')) {
      return Response.json(JSON.parse(init.body).code === 'good' ? { access_token: 'gho_1' } : { error: 'bad_verification_code' });
    }
    if (key.endsWith('/user')) {
      return Response.json({ login: 'ada', avatar_url: 'https://a/ada.png' });
    }
    if (key.includes('/user/installations?')) {
      return Response.json({ total_count: installations.length, installations });
    }
    if (key.includes('/user/installations/7/repositories')) {
      return Response.json({ total_count: 1, repositories: [{ full_name: 'ada/secret', private: true, default_branch: 'main' }] });
    }
    if (refused && key.includes('/repos/')) {
      return Response.json({ message: 'Resource not accessible by integration' }, { status: 403 });
    }
    if (key.endsWith('/repos/ada/secret')) {
      return Response.json({ full_name: 'ada/secret', private: true });
    }
    if (key.includes('/branches')) {
      return Response.json([{ name: 'main' }, { name: 'dev' }]);
    }
    if (key.includes('/tarball/')) {
      return new Response(tarOf({ 'ada-secret-c0/index.html': '<h1>hi</h1>' }));
    }
    if (key.includes('/commits/main')) {
      return Response.json({ sha: 'c0' });
    }
    if (key.includes('/pulls')) {
      return Response.json({ html_url: 'https://github.com/ada/secret/pull/1' });
    }
    if (key.includes('/git/commits/c0')) {
      return Response.json({ tree: { sha: 't0' } });
    }
    if (key.includes('/git/')) {
      return Response.json({ sha: 'x' });
    }
    return new Response('missing', { status: 404 });
  };

  return { calls, send };
}

async function serverOf(env, send, extra = {}) {
  const { createServer } = await import('node:http');
  const server = createServer(handlerOf({ env, send, ...extra }));
  await new Promise((resolve) => server.listen(0, resolve));
  const base = `http://localhost:${server.address().port}`;
  const go = (path, init = {}) => fetch(base + path, { redirect: 'manual', ...init });

  return { base, go, close: () => server.close() };
}

async function signedIn(go) {
  const start = await go('/auth/github');
  const state = new URL(start.headers.get('location')).searchParams.get('state');
  const pending = start.headers.get('set-cookie').split(';')[0];
  const back = await go(`/auth/github/callback?code=good&state=${state}`, { headers: { cookie: pending } });

  return { back, cookie: back.headers.get('set-cookie')?.split(';')[0] };
}

test('without a GitHub App, sign-in says how to enable it and public repos still open', async () => {
  const { send } = gitHubMock();
  const server = await serverOf({}, send);

  assert.deepEqual(await (await server.go('/api/me')).json(), { signIn: 'unavailable' });
  const start = await server.go('/auth/github');
  assert.equal(start.status, 503);
  assert.match(await start.text(), /set GITHUB_APP_CLIENT_ID/);

  server.close();
});

test('signing in keeps the token on the server behind an httpOnly cookie', async () => {
  const { send } = gitHubMock();
  const server = await serverOf(OAUTH_ENV, send);

  const start = await server.go('/auth/github');
  assert.equal(start.status, 302);
  assert.equal(new URL(start.headers.get('location')).searchParams.get('redirect_uri'), `${server.base}/auth/github/callback`);

  const { back, cookie } = await signedIn(server.go);
  assert.equal(back.status, 302);
  assert.match(back.headers.get('set-cookie'), /HttpOnly/);
  assert.doesNotMatch(back.headers.get('set-cookie'), /gho_1/);
  assert.deepEqual(await (await server.go('/api/me', { headers: { cookie } })).json(), { signIn: 'signed-in', login: 'ada', avatar: 'https://a/ada.png', installUrl: INSTALL_URL });

  server.close();
});

test('a callback whose state was not issued here is refused', async () => {
  const { send } = gitHubMock();
  const server = await serverOf(OAUTH_ENV, send);

  assert.equal((await server.go('/auth/github/callback?code=good&state=forged')).status, 400);

  server.close();
});

test('a signed-in user lists their repos and opens a private one through the API', async () => {
  const { calls, send } = gitHubMock();
  const server = await serverOf(OAUTH_ENV, send);
  const { cookie } = await signedIn(server.go);

  assert.deepEqual(await (await server.go('/api/repos', { headers: { cookie } })).json(), [{ name: 'ada/secret', private: true, branch: 'main' }]);

  const opened = await (await server.go('/api/repo?repo=ada/secret&ref=main', { headers: { cookie } })).json();
  assert.deepEqual(opened, { files: { 'index.html': Buffer.from('<h1>hi</h1>').toString('base64') }, commit: 'c0' });
  assert.ok(calls.some((c) => c.key === 'GET https://api.github.com/repos/ada/secret/tarball/main' && c.headers.authorization === 'Bearer gho_1'));

  server.close();
});

test('without an installation the access answer asks to install the app', async () => {
  const { send } = gitHubMock({ installations: [] });
  const server = await serverOf(OAUTH_ENV, send);
  const { cookie } = await signedIn(server.go);

  assert.deepEqual(await (await server.go('/api/access', { headers: { cookie } })).json(), { repos: [], needsInstall: true, installUrl: INSTALL_URL });
  assert.equal((await (await server.go('/api/me', { headers: { cookie } })).json()).installUrl, INSTALL_URL);

  server.close();
});

test('with an installation the access answer lists its repos', async () => {
  const { send } = gitHubMock();
  const server = await serverOf(OAUTH_ENV, send);
  const { cookie } = await signedIn(server.go);

  const access = await (await server.go('/api/access', { headers: { cookie } })).json();
  assert.equal(access.needsInstall, false);
  assert.deepEqual(access.repos, [{ name: 'ada/secret', private: true, branch: 'main' }]);

  server.close();
});

test('a repo the app cannot reach answers 403 with the install link', async () => {
  const { send } = gitHubMock({ refused: true });
  const server = await serverOf(OAUTH_ENV, send);
  const { cookie } = await signedIn(server.go);

  const answer = await server.go('/api/repo?repo=ada/secret&ref=main', { headers: { cookie } });
  assert.equal(answer.status, 403);
  const body = await answer.json();
  assert.equal(body.installUrl, INSTALL_URL);
  assert.match(body.error, /Give Feega access/);

  server.close();
});

test('coming back from installing the app goes home when signed in, to sign-in otherwise', async () => {
  const { send } = gitHubMock();
  const server = await serverOf(OAUTH_ENV, send);
  const { cookie } = await signedIn(server.go);

  const signedBack = await server.go('/auth/github/callback?installation_id=9&setup_action=install', { headers: { cookie } });
  assert.equal(signedBack.status, 302);
  assert.equal(signedBack.headers.get('location'), '/');

  const anonymous = await server.go('/auth/github/callback?code=good&installation_id=9&setup_action=install');
  assert.equal(anonymous.status, 302);
  assert.equal(anonymous.headers.get('location'), '/auth/github');

  server.close();
});

test('repos need a session', async () => {
  const { send } = gitHubMock();
  const server = await serverOf(OAUTH_ENV, send);

  assert.equal((await server.go('/api/repos')).status, 401);
  assert.equal((await server.go('/api/pull', { method: 'POST', body: '{}' })).status, 401);

  server.close();
});

test('open pull request commits the edits and answers with the PR address', async () => {
  const { calls, send } = gitHubMock();
  const server = await serverOf(OAUTH_ENV, send);
  const { cookie } = await signedIn(server.go);

  const answer = await server.go('/api/pull', {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify({ repo: 'ada/secret', ref: 'main', commit: 'c0', files: { 'index.html': '<h1>bye</h1>' }, patch: 'diff --git a/index.html b/index.html' })
  });

  assert.deepEqual(await answer.json(), { url: 'https://github.com/ada/secret/pull/1' });
  const ref = calls.find((c) => c.key.endsWith('/git/refs'));
  assert.match(JSON.parse(ref.body).ref, /^refs\/heads\/feega\/[0-9a-f]{8}$/);
  assert.match(JSON.parse(calls.find((c) => c.key.endsWith('/pulls')).body).body, /index\.html/);

  server.close();
});

const READER = async () => Response.json({ full_name: 'ada/site' });

async function roomsServerOf() {
  const sessions = sessionStore();
  const server = createServer(handlerOf({ env: {}, send: READER, sessions }));
  attachRooms(server, { sessions, env: {}, send: READER });
  await new Promise((resolve) => server.listen(0, resolve));
  const member = (login) => ({ headers: { cookie: cookieOf(sessions.start({ grant: { token: `gho_${login}`, expiresAt: Infinity }, user: { login } })).split(';')[0] } });

  return { base: `localhost:${server.address().port}`, member, close: () => server.close() };
}

test('two pages of the same repo see each other and their selection', async () => {
  const server = await roomsServerOf();
  const url = `ws://${server.base}/room?repo=ada/site&ref=main`;
  const next = (socket) => new Promise((resolve) => socket.once('message', (data) => resolve(JSON.parse(String(data)))));

  const first = new WebSocket(url, server.member('ada'));
  await next(first);
  const second = new WebSocket(url, server.member('bob'));
  const [joined] = await Promise.all([next(first), next(second)]);
  assert.deepEqual(joined.peers.map((p) => p.name), ['ada', 'bob']);

  second.send(JSON.stringify({ kind: 'select', selection: 'src/App.jsx:3:5' }));
  const seen = await next(first);
  assert.equal(seen.peers.find((p) => p.name === 'bob').selection, 'src/App.jsx:3:5');

  first.close();
  second.close();
  server.close();
});

test('a computer joins the room of its connect code, under its own name, and learns the repo', async () => {
  const server = await roomsServerOf();
  const { base } = server;
  const next = (socket) => new Promise((resolve) => socket.once('message', (data) => resolve(JSON.parse(String(data)))));

  const { code } = await (await fetch(`http://${base}/api/connect?repo=ada/site&ref=main`, server.member('ada'))).json();
  const page = new WebSocket(`ws://${base}/room?repo=ada/site&ref=main`, server.member('ada'));
  await next(page);
  const computer = new WebSocket(`ws://${base}/room?${new URLSearchParams({ code, name: "ada's computer" })}`);
  const [hello, seen] = await Promise.all([next(computer), next(page)]);

  assert.deepEqual(hello, { kind: 'room', repo: 'ada/site', ref: 'main', id: roomIdOf('ada/site', 'main') });
  assert.deepEqual(seen.peers.map((p) => [p.name, p.role]), [['ada', 'editor'], ["ada's computer", 'computer']]);

  page.close();
  computer.close();
  server.close();
});

test('a forged connect code is refused before the room', async () => {
  const server = createServer();
  attachRooms(server, { sessions: sessionStore(), env: {} });
  await new Promise((resolve) => server.listen(0, resolve));

  const refused = new WebSocket(`ws://localhost:${server.address().port}/room?code=junk`);
  const outcome = await new Promise((resolve) => refused.once('error', () => resolve('refused')).once('open', () => resolve('open')));

  assert.equal(outcome, 'refused');
  server.close();
});

test('a signed-in user lists the branches of a repo', async () => {
  const { send } = gitHubMock();
  const server = await serverOf(OAUTH_ENV, send);
  const { cookie } = await signedIn(server.go);

  assert.deepEqual(await (await server.go('/api/branches?repo=ada/secret', { headers: { cookie } })).json(), ['main', 'dev']);
  assert.equal((await server.go('/api/branches?repo=ada/secret')).status, 401);

  server.close();
});

test('the page gets the desktop app styles and fonts', async () => {
  const server = await serverOf({}, gitHubMock().send);

  for (const path of ['/desktop/style.css', '/desktop/tokens.css', '/desktop/fonts/bdo-grotesk-variable.woff2', '/tab-bar.css']) {
    assert.equal((await server.go(path)).status, 200, path);
  }

  server.close();
});

test('a review link opens the app as a guest when sign-in is not set up', async () => {
  const server = await serverOf({}, gitHubMock().send);

  const page = await server.go('/open?repo=ada/site&ref=main');
  assert.equal(page.status, 200);
  assert.match(await page.text(), /<html/i);

  server.close();
});

async function backFrom(go, start) {
  const state = new URL(start.headers.get('location')).searchParams.get('state');
  const pending = start.headers.get('set-cookie').split(';')[0];
  return go(`/auth/github/callback?code=good&state=${state}`, { headers: { cookie: pending } });
}

test('a review link sends a signed-out user to sign in, then back to the same link', async () => {
  const server = await serverOf(OAUTH_ENV, gitHubMock().send);
  const link = '/open?repo=ada/secret&ref=dev&room=r1';

  const out = await server.go(link);
  assert.equal(out.status, 302);
  assert.equal(out.headers.get('location'), `/auth/github?next=${encodeURIComponent(link)}`);

  const back = await backFrom(server.go, await server.go(out.headers.get('location')));
  assert.equal(back.headers.get('location'), link);

  const cookie = back.headers.get('set-cookie').split(';')[0];
  assert.equal((await server.go(link, { headers: { cookie } })).status, 200);

  server.close();
});

test('sign-in returns only to a review link of this server', async () => {
  const server = await serverOf(OAUTH_ENV, gitHubMock().send);

  const back = await backFrom(server.go, await server.go(`/auth/github?next=${encodeURIComponent('https://evil.example/open?repo=a/b')}`));
  assert.equal(back.headers.get('location'), '/');

  server.close();
});

test('a page joining a room asks the computer for the files it changed', async () => {
  const server = await roomsServerOf();
  const { base } = server;
  const next = (socket) => new Promise((resolve) => socket.once('message', (data) => resolve(JSON.parse(String(data)))));

  const { code } = await (await fetch(`http://${base}/api/connect?repo=ada/site&ref=main`, server.member('ada'))).json();
  const computer = new WebSocket(`ws://${base}/room?${new URLSearchParams({ code })}`);
  const heard = [];
  computer.on('message', (data) => heard.push(JSON.parse(String(data)).kind));
  const page = new WebSocket(`ws://${base}/room?repo=ada/site&ref=main`, server.member('ada'));
  await next(page);

  page.send(JSON.stringify({ kind: 'sync' }));
  const synced = new Promise((resolve) => computer.on('message', (data) => JSON.parse(String(data)).kind === 'sync' && resolve()));
  await synced;
  assert.ok(heard.includes('sync'));

  page.close();
  computer.close();
  server.close();
});

test('the page learns the id of its room, for the review link of the editor', async () => {
  const server = await serverOf({}, gitHubMock().send);

  assert.deepEqual(await (await server.go('/api/room?repo=ada/site&ref=main')).json(), { id: roomIdOf('ada/site', 'main') });

  server.close();
});

async function published(days = 7) {
  const { send } = gitHubMock();
  const previews = await mkdtemp(join(tmpdir(), 'feega-previews-'));
  const server = await serverOf(OAUTH_ENV, send, { previews });
  const { cookie } = await signedIn(server.go);
  const files = {
    'index.html': Buffer.from('<script src="/assets/a.js"></script><link href="/assets/a.css">').toString('base64'),
    'assets/a.js': Buffer.from('x()').toString('base64'),
    'assets/a.css': Buffer.from('b{background:url(/assets/i.png)}').toString('base64')
  };
  const answer = await server.go('/api/previews', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ repo: 'ada/secret', days, files }) });

  return { server, cookie, answer };
}

test('publishing a client preview needs a signed-in user', async () => {
  const server = await serverOf(OAUTH_ENV, gitHubMock().send, { previews: await mkdtemp(join(tmpdir(), 'feega-previews-')) });

  const answer = await server.go('/api/previews', { method: 'POST', body: JSON.stringify({ repo: 'ada/secret', days: 7, files: {} }) });
  assert.equal(answer.status, 401);

  server.close();
});

test('a client preview link opens the built app without signing in, files rebased under its path', async () => {
  const { server, answer } = await published();
  const { url, id, expiresAt } = await answer.json();
  assert.match(url, new RegExp(`/p/${id}\\?t=`));
  assert.ok(expiresAt > Date.now());

  const entry = await server.go(new URL(url).pathname + new URL(url).search);
  assert.equal(entry.status, 302);
  assert.equal(entry.headers.get('location'), `/p/${id}/`);
  const cookie = entry.headers.get('set-cookie').split(';')[0];
  assert.match(entry.headers.get('set-cookie'), new RegExp(`Path=/p/${id}`));

  const page = await server.go(`/p/${id}/`, { headers: { cookie } });
  assert.equal(page.headers.get('content-type'), 'text/html');
  assert.equal(page.headers.get('cross-origin-embedder-policy'), null);
  assert.equal(await page.text(), `<script src="/p/${id}/assets/a.js"></script><link href="/p/${id}/assets/a.css">`);

  const css = await server.go(`/p/${id}/assets/a.css`, { headers: { cookie } });
  assert.equal(css.headers.get('content-type'), 'text/css');
  assert.equal(await css.text(), `b{background:url(/p/${id}/assets/i.png)}`);

  assert.equal((await server.go(`/p/${id}/some/route`, { headers: { cookie } })).headers.get('content-type'), 'text/html');
  assert.equal((await server.go(`/p/${id}/assets/missing.js`, { headers: { cookie } })).status, 404);

  server.close();
});

test('a client preview without a valid token shows a friendly page, never the files', async () => {
  const { server, answer } = await published();
  const { id } = await answer.json();

  for (const path of [`/p/${id}/`, `/p/${id}/assets/a.js`, `/p/${id}?t=forged`]) {
    const refused = await server.go(path);
    assert.equal(refused.status, 403);
    assert.match(await refused.text(), /expired or is not valid/);
  }

  server.close();
});

test('a revoked client preview stops opening', async () => {
  const { server, cookie, answer } = await published();
  const { url, id } = await answer.json();

  const revoked = await server.go(`/api/previews?id=${id}`, { method: 'DELETE', headers: { cookie } });
  assert.equal(revoked.status, 200);

  const entry = await server.go(new URL(url).pathname + new URL(url).search);
  assert.equal(entry.status, 404);
  assert.match(await entry.text(), /no longer available/);

  server.close();
});

const DEP_KEY = 'a'.repeat(64);

async function depcacheServer() {
  const depcache = await mkdtemp(join(tmpdir(), 'feega-depcache-'));
  return serverOf(OAUTH_ENV, gitHubMock().send, { depcache, maxDepcacheBytes: 8 });
}

const storeDeps = (server, cookie, bytes) => server.go(`/api/depcache/${DEP_KEY}`, { method: 'PUT', headers: cookie ? { cookie } : {}, body: bytes });

test('a signed-in user stores installed dependencies that anyone fetches back by key', async () => {
  const server = await depcacheServer();
  const { cookie } = await signedIn(server.go);

  assert.equal((await storeDeps(server, cookie, new Uint8Array([1, 2, 3]))).status, 200);
  const got = await server.go(`/api/depcache/${DEP_KEY}`);
  assert.deepEqual(new Uint8Array(await got.arrayBuffer()), new Uint8Array([1, 2, 3]));

  server.close();
});

test('storing dependencies needs a signed-in user', async () => {
  const server = await depcacheServer();

  assert.equal((await storeDeps(server, null, new Uint8Array([1]))).status, 401);

  server.close();
});

test('a stored key is never overwritten', async () => {
  const server = await depcacheServer();
  const { cookie } = await signedIn(server.go);

  await storeDeps(server, cookie, new Uint8Array([1]));
  await storeDeps(server, cookie, new Uint8Array([9]));
  const got = await server.go(`/api/depcache/${DEP_KEY}`);
  assert.deepEqual(new Uint8Array(await got.arrayBuffer()), new Uint8Array([1]));

  server.close();
});

test('dependencies over the size cap are refused', async () => {
  const server = await depcacheServer();
  const { cookie } = await signedIn(server.go);

  assert.equal((await storeDeps(server, cookie, new Uint8Array(9))).status, 413);
  assert.equal((await server.go(`/api/depcache/${DEP_KEY}`)).status, 404);

  server.close();
});

test('a key that is not a sha-256 is not found', async () => {
  const server = await depcacheServer();

  assert.equal((await server.go('/api/depcache/..%2Fserver.mjs')).status, 404);

  server.close();
});
