import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, relative, resolve, sep } from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { untar } from './untar.mjs';
import { AccessError, authorizeUrl, github, grantOf, installUrlOf, keeperOf } from './github.mjs';
import { cookieOf, sessionStore } from './sessions.mjs';
import { WebSocketServer } from 'ws';
import { Role, roomIdOf, roomKeyOf, roomsOf } from './rooms.mjs';
import { codeOf, roomOfCode, secretOf } from './connect.mjs';
import { REFUSALS, Verdict, accessOf } from './access.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const CORE = join(HERE, 'node_modules/@vivari/core/dist');
const PUBLIC = join(HERE, 'public');
const VENDOR = join(HERE, 'vendor');
const DESKTOP = resolve(HERE, '../desktop/src/renderer');
const TAB_BAR = resolve(HERE, '../inspect/src/webview/tab-bar.css');
const FEEGA = resolve(HERE, process.env.FEEGA_DIST ?? '../npx/dist');
const PORT = Number(process.env.PORT ?? 4700);
const MAX_REPO_BYTES = 40 * 1024 * 1024;
const SKIPPED_DIRS = new Set(['node_modules', '.git', '.svelte-kit', '.next', 'dist']);
const HTTP_OK = 200;
const HTTP_FOUND = 302;
const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;
const HTTP_BAD_GATEWAY = 502;
const HTTP_UNAVAILABLE = 503;
const CALLBACK = '/auth/github/callback';
const PR_TITLE = 'Edit with Feega';
const PR_ID_BYTES = 4;
const STATE_BYTES = 16;
const OPEN_PATH = '/open';
const HOME = '/';
const NO_OAUTH = 'sign in unavailable, set GITHUB_APP_CLIENT_ID, GITHUB_APP_CLIENT_SECRET and GITHUB_APP_SLUG';

const SignIn = { Unavailable: 'unavailable', SignedOut: 'signed-out', SignedIn: 'signed-in' };

const TYPES = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
};

const ISOLATION = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Service-Worker-Allowed': '/'
};

const ROUTES = [
  { prefix: '/core/', root: CORE },
  { prefix: '/assets/', root: join(CORE, 'assets') },
  { prefix: '/vendor/', root: VENDOR },
  { prefix: '/desktop/', root: DESKTOP },
  { prefix: '/', root: PUBLIC }
];

const REPO = /^([\w.-]+)\/([\w.-]+)$/;

function send(res, status, body, type = 'text/plain', headers = {}) {
  res.writeHead(status, { ...ISOLATION, 'Content-Type': type, ...headers });
  res.end(body);
}

const sendJson = (res, value) => send(res, HTTP_OK, JSON.stringify(value), TYPES['.json']);

const redirect = (res, location, cookie) => send(res, HTTP_FOUND, '', 'text/plain', { Location: location, 'Set-Cookie': cookie });

async function bodyOf(req) {
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(chunk);
  }

  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function fileOf(path) {
  if (path === '/sw.js') {
    return join(CORE, 'assets/sw.js');
  }
  if (path === '/tab-bar.css') {
    return TAB_BAR;
  }

  const route = ROUTES.find((r) => path.startsWith(r.prefix));
  const file = resolve(route.root, `.${path.slice(route.prefix.length - 1)}`);
  if (!file.startsWith(route.root)) {
    return null;
  }

  return file.endsWith(sep) || path === '/' ? join(file, 'index.html') : file;
}

async function filesUnder(dir) {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  const files = entries.filter((e) => e.isFile());
  const pairs = await Promise.all(files.map(async (e) => {
    const full = join(e.parentPath, e.name);
    return [relative(dir, full), (await readFile(full)).toString('base64')];
  }));

  return Object.fromEntries(pairs);
}

const keptPath = (path) => !path.split('/').some((part) => SKIPPED_DIRS.has(part));

async function publicTarball(repo, ref, fetchFn) {
  const response = await fetchFn(`https://codeload.github.com/${repo}/tar.gz/${ref}`);
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status} for ${repo}@${ref}`);
  }

  return new Uint8Array(await response.arrayBuffer());
}

function filesOf(tarball) {
  const packed = Buffer.from(tarball);
  if (packed.length > MAX_REPO_BYTES) {
    throw new Error('repository too large for the prototype');
  }

  const files = {};
  for (const entry of untar(gunzipSync(packed))) {
    const path = entry.path.split('/').slice(1).join('/');
    if (!path || !keptPath(path)) {
      continue;
    }
    files[path] = entry.data.toString('base64');
  }

  return files;
}

const REFUSED_STATUS = { [Verdict.SignIn]: HTTP_UNAUTHORIZED, [Verdict.NoAccess]: HTTP_FORBIDDEN };

export function handlerOf({ env = process.env, send: fetchFn = fetch, sessions = sessionStore(), readers = accessOf({ env, sessions, send: fetchFn }) } = {}) {
  const clientId = env.GITHUB_APP_CLIENT_ID;
  const secret = env.GITHUB_APP_CLIENT_SECRET;
  const installUrl = installUrlOf(env.GITHUB_APP_SLUG);
  const app = { clientId, secret };
  const oauth = clientId && secret && env.GITHUB_APP_SLUG ? SignIn.SignedOut : SignIn.Unavailable;

  const hubOfGrant = (grant, onRenew) => github(keeperOf({ grant, app, send: fetchFn, onRenew }), { send: fetchFn, installUrl });

  function hubOf(req) {
    const session = sessions.of(req.headers.cookie);
    if (!session?.grant) {
      return null;
    }

    return hubOfGrant(session.grant, (grant) => sessions.update(req.headers.cookie, { ...session, grant }));
  }

  function signIn(req, res, url) {
    if (oauth === SignIn.Unavailable) {
      return send(res, HTTP_UNAVAILABLE, NO_OAUTH);
    }

    const state = randomBytes(STATE_BYTES).toString('hex');
    const id = sessions.start({ state, next: returnOf(url) });
    redirect(res, authorizeUrl({ clientId, state, redirect: `http://${req.headers.host}${CALLBACK}` }), cookieOf(id));
  }

  function installed(req, res) {
    const home = sessions.of(req.headers.cookie)?.grant ? '/' : '/auth/github';
    send(res, HTTP_FOUND, '', 'text/plain', { Location: home });
  }

  async function callback(req, res, url) {
    if (url.searchParams.has('setup_action')) {
      return installed(req, res);
    }

    const pending = sessions.of(req.headers.cookie);
    if (!pending?.state || pending.state !== url.searchParams.get('state')) {
      return send(res, HTTP_BAD_REQUEST, 'sign-in expired, try again');
    }

    sessions.end(req.headers.cookie);
    let grant = await grantOf({ clientId, secret, code: url.searchParams.get('code'), send: fetchFn });
    const user = await hubOfGrant(grant, (renewed) => (grant = renewed)).user();
    redirect(res, pending.next ?? HOME, cookieOf(sessions.start({ grant, user })));
  }

  function openLink(req, res, url) {
    if (oauth === SignIn.SignedOut && !sessions.of(req.headers.cookie)?.grant) {
      return send(res, HTTP_FOUND, '', 'text/plain', { Location: `/auth/github?next=${encodeURIComponent(url.pathname + url.search)}` });
    }

    return serveFile(res, new URL(HOME, url));
  }

  function me(req, res) {
    const user = sessions.of(req.headers.cookie)?.user;
    if (oauth === SignIn.Unavailable || !user) {
      return sendJson(res, { signIn: oauth });
    }

    sendJson(res, { signIn: SignIn.SignedIn, ...user, installUrl });
  }

  async function repo(req, res, url) {
    const name = url.searchParams.get('repo') ?? '';
    if (!REPO.test(name)) {
      return send(res, HTTP_BAD_REQUEST, 'repo must look like owner/name');
    }

    const ref = url.searchParams.get('ref') || 'HEAD';
    const hub = hubOf(req);
    if (!hub) {
      return sendJson(res, { files: filesOf(await publicTarball(name, ref, fetchFn)), commit: null });
    }

    const [tarball, commit] = await Promise.all([hub.tarball(name, ref), hub.headOf(name, ref)]);
    sendJson(res, { files: filesOf(tarball), commit });
  }

  async function connect(req, res, url) {
    const name = url.searchParams.get('repo') ?? '';
    if (!REPO.test(name)) {
      return send(res, HTTP_BAD_REQUEST, 'repo must look like owner/name');
    }

    const verdict = await readers.verdictOf(req.headers.cookie, name);
    if (verdict !== Verdict.Allowed) {
      return send(res, REFUSED_STATUS[verdict], REFUSALS[verdict]);
    }

    sendJson(res, { code: codeOf({ repo: name, ref: url.searchParams.get('ref') || 'HEAD' }, secretOf(env)) });
  }

  async function branches(req, res, hub, url) {
    const name = url.searchParams.get('repo') ?? '';
    if (!REPO.test(name)) {
      return send(res, HTTP_BAD_REQUEST, 'repo must look like owner/name');
    }

    sendJson(res, await hub.branches(name));
  }

  async function pull(req, res, hub) {
    const { repo: name, ref, commit, files, patch } = await bodyOf(req);
    const id = randomBytes(PR_ID_BYTES).toString('hex');
    const body = `Edited with Feega Cloud.\n\n\`\`\`diff\n${patch}\n\`\`\``;
    sendJson(res, { url: await hub.pullRequest({ repo: name, ref, commit, id, files, title: PR_TITLE, body }) });
  }

  async function access(req, res, hub) {
    const repos = await hub.repos();
    sendJson(res, { repos, needsInstall: repos.length === 0, installUrl });
  }

  const routes = {
    'GET /auth/github': signIn,
    [`GET ${CALLBACK}`]: callback,
    'POST /auth/logout': (req, res) => (sessions.end(req.headers.cookie), sendJson(res, { signIn: oauth })),
    'GET /api/me': me,
    'GET /api/feega': async (req, res) => send(res, HTTP_OK, JSON.stringify(await filesUnder(FEEGA)), TYPES['.json']),
    'GET /api/repo': repo,
    'GET /api/connect': connect,
    [`GET ${OPEN_PATH}`]: openLink,
    'GET /api/room': (req, res, url) => sendJson(res, { id: roomIdOf(url.searchParams.get('repo') ?? '', url.searchParams.get('ref') ?? '') })
  };

  const signedInRoutes = {
    'GET /api/repos': async (req, res, hub) => sendJson(res, await hub.repos()),
    'GET /api/access': access,
    'GET /api/branches': branches,
    'POST /api/pull': pull
  };

  async function routed(req, res, url) {
    const key = `${req.method} ${url.pathname}`;
    if (routes[key]) {
      return routes[key](req, res, url);
    }
    if (!signedInRoutes[key]) {
      return serveFile(res, url);
    }

    const hub = hubOf(req);
    if (!hub) {
      return send(res, HTTP_UNAUTHORIZED, 'sign in with GitHub first');
    }

    return signedInRoutes[key](req, res, hub, url);
  }

  return (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    routed(req, res, url).catch((error) => failed(res, error));
  };
}

function returnOf(url) {
  const next = url.searchParams.get('next') ?? '';
  return next.startsWith(`${OPEN_PATH}?`) ? next : HOME;
}

function failed(res, error) {
  if (error instanceof AccessError) {
    return send(res, HTTP_FORBIDDEN, JSON.stringify({ error: error.message, installUrl: error.installUrl }), TYPES['.json']);
  }

  send(res, HTTP_BAD_GATEWAY, error.message);
}

async function serveFile(res, url) {
  const file = fileOf(decodeURIComponent(url.pathname));
  if (!file) {
    return send(res, HTTP_NOT_FOUND, 'not found');
  }

  try {
    send(res, HTTP_OK, await readFile(file), TYPES[extname(file)] ?? 'application/octet-stream');
  } catch {
    send(res, HTTP_NOT_FOUND, 'not found');
  }
}

const ROOM_PATH = '/room';
const RoomMessage = { Select: 'select', Write: 'write', Sync: 'sync' };

const COMPUTER = 'computer';
const MAX_NAME = 60;

async function editorSeatOf(req, url, { sessions, access }) {
  const repo = url.searchParams.get('repo') ?? '';
  if (!REPO.test(repo)) {
    return null;
  }

  const login = sessions.of(req.headers.cookie)?.user?.login;
  const verdict = await access.verdictOf(req.headers.cookie, repo);
  return { repo, ref: url.searchParams.get('ref') ?? '', login, role: Role.Editor, verdict };
}

async function seatOf(req, url, { sessions, env, access }) {
  const code = url.searchParams.get('code');
  if (code === null) {
    return editorSeatOf(req, url, { sessions, access });
  }

  const room = roomOfCode(code, secretOf(env));
  if (!room) {
    return null;
  }

  return { ...room, login: (url.searchParams.get('name') || COMPUTER).slice(0, MAX_NAME), role: Role.Computer, verdict: Verdict.Allowed };
}

function refuse(socket, verdict) {
  socket.send(JSON.stringify({ kind: 'refused', reason: verdict, message: REFUSALS[verdict] }));
  socket.close();
}

export function attachRooms(server, { sessions, env = process.env, send = fetch, access = accessOf({ env, sessions, send }), rooms = roomsOf() }) {
  const sockets = new WebSocketServer({ noServer: true });
  let guests = 0;

  function joined(socket, seat) {
    const name = seat.login ?? `guest-${++guests}`;
    const tell = (message) => socket.send(JSON.stringify(message));
    if (seat.role === Role.Computer) {
      tell({ kind: 'room', repo: seat.repo, ref: seat.ref, id: roomIdOf(seat.repo, seat.ref) });
    }
    const member = rooms.join(roomKeyOf(seat.repo, seat.ref), { name, role: seat.role, send: tell });

    socket.on('message', (data) => {
      const message = JSON.parse(String(data));
      const handle = {
        [RoomMessage.Select]: () => member.select(message.selection),
        [RoomMessage.Write]: () => member.write(message.path, message.content),
        [RoomMessage.Sync]: member.sync
      }[message.kind];
      handle?.();
    });
    socket.on('close', member.leave);
  }

  async function upgraded(req, socket, head) {
    const url = new URL(req.url, 'http://localhost');
    const seat = url.pathname === ROOM_PATH ? await seatOf(req, url, { sessions, env, access }) : null;
    if (!seat) {
      return socket.destroy();
    }

    sockets.handleUpgrade(req, socket, head, (ws) => (seat.verdict === Verdict.Allowed ? joined(ws, seat) : refuse(ws, seat.verdict)));
  }

  server.on('upgrade', (req, socket, head) => upgraded(req, socket, head).catch(() => socket.destroy()));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const sessions = sessionStore();
  const access = accessOf({ env: process.env, sessions });
  const server = http.createServer(handlerOf({ sessions, readers: access }));
  attachRooms(server, { sessions, access });
  server.listen(PORT, () => console.log(`feega cloud prototype on http://localhost:${PORT}`));
}
