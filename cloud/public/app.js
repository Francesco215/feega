import { Vivari } from '/core/index.js';
import { changesOf, patchOf } from '/patch.js';
import { editingOf, othersOf, selectionOf } from '/presence.js';
import { shared, writesLedger } from '/coedit.js';
import { vmLockfile } from '/lockfile.js';
import { PrefixKept, sveltekitInVm, sveltekitOutOfVm } from '/sveltekit.js';
import { nextInVm, nextOutOfVm } from '/nextjs.js';
import { repoOf } from '/picker.js';
import { framedPreviewOf } from '/preview-url.js';
import { CJS_BROKEN, PATCHES_VERSION, esmEntryOf, syncStepsOf } from '/after-install.js';
import { browserStore, depCache, depKeyOf, serverStore } from '/depcache.js';
import { buildPlanOf, uploadOf } from '/client-preview.js';

const APP_DIR = '/app';
const FEEGA_DIR = '/feega';
const EDITOR_PORT = 4000;
const NPM_LOCKFILE = 'package-lock.json';
const BUILD_OUTPUT = ['.svelte-kit', '.next', 'dist', '.vite'];
const NODE_MODULES = `${APP_DIR}/node_modules`;
const DEV_CACHES = ['.vite', '.cache'];
const OPEN_PATH = '/open';
const FEEGA_ENV = { FEEGA_VM_PREVIEW: `${location.origin}/preview/{port}/`, FEEGA_TELEMETRY: '0' };

const Phase = {
  Idle: 'idle',
  Booting: 'booting the VM',
  Fetching: 'fetching the repository',
  Installing: 'installing dependencies',
  Restoring: 'restoring dependencies',
  Starting: 'starting Feega',
  Ready: 'ready',
  Failed: 'failed'
};

const $ = (id) => document.getElementById(id);
const editor = $('editor');
const timings = {};
const started = performance.now();
const SignIn = { Unavailable: 'unavailable', SignedOut: 'signed-out', SignedIn: 'signed-in' };
const SELECTED = 'selected';
const PEERS = 'peers';
const COMPUTER = 'computer';
const SHARE_EVERY_MS = 1500;
const ClientPreviewKind = { Ask: 'client-preview', Revoke: 'client-preview-revoke', Answer: 'client-preview-answer' };
const TEXT_ASSET = /\.(js|mjs|css)$/;
const BASE64_CHUNK = 0x8000;

let original = {};
let mounted = {};
let opened = { repo: '', ref: '', commit: null };
let account = { signIn: SignIn.Unavailable };
let vm;
const deps = depCache({ local: browserStore(), remote: serverStore({ canStore: () => account.signIn !== SignIn.SignedOut }) });

window.feegaCloud = { timings, phase: () => $('phase').textContent, vm: () => vm, original: () => original };

function log(text) {
  $('log').textContent += text.replace(/\x1b\[[0-9;?]*[a-zA-Z]/g, '');
  $('log').scrollTop = $('log').scrollHeight;
}

function enter(phase) {
  timings[phase] = Math.round(performance.now() - started);
  $('phase').textContent = phase;
  window.dispatchEvent(new CustomEvent('feega-phase', { detail: phase }));
  log(`\n[${phase}] +${timings[phase]}ms\n`);
}

const bytesOf = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

function treeOf(files) {
  const root = {};
  for (const [path, contents] of Object.entries(files)) {
    const parts = path.split('/');
    const name = parts.pop();
    let dir = root;
    for (const part of parts) {
      dir[part] ??= { directory: {} };
      dir = dir[part].directory;
    }
    dir[name] = { file: { contents } };
  }

  return root;
}

const bytesByPath = (files) => Object.fromEntries(Object.entries(files).map(([path, base64]) => [path, bytesOf(base64)]));

const textByPath = (files) => Object.fromEntries(Object.entries(files).map(([path, bytes]) => [path, new TextDecoder().decode(bytes)]));

function installable(files) {
  const bytes = bytesByPath(files);
  const lock = bytes[NPM_LOCKFILE] && vmLockfile(new TextDecoder().decode(bytes[NPM_LOCKFILE]));
  const { [NPM_LOCKFILE]: _, ...rest } = bytes;

  return lock ? { ...rest, [NPM_LOCKFILE]: new TextEncoder().encode(lock) } : rest;
}

const HTTP_FORBIDDEN = 403;
const HTTP_UNAVAILABLE = 503;

async function refusal(response) {
  const text = await response.text();
  if (response.status === HTTP_FORBIDDEN) {
    window.dispatchEvent(new CustomEvent('feega-access', { detail: JSON.parse(text) }));
  }

  return text;
}

async function json(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(await refusal(response));
  }

  return response.json();
}

async function run(command, args, cwd, env = {}) {
  const proc = await vm.spawn(command, args, { cwd, env });
  proc.output.pipeTo(new WritableStream({ write: log }));
  return proc;
}

async function install() {
  const proc = await run('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts'], APP_DIR);
  const code = await proc.exit;
  if (code !== 0) {
    throw new Error(`npm install exited with ${code}`);
  }
}

const readJson = async (path) => JSON.parse(await vm.fs.readFile(path, 'utf-8'));

const installedPath = (pkg) => `${APP_DIR}/node_modules/${pkg}/package.json`;

async function useEsmEntries() {
  for (const pkg of CJS_BROKEN) {
    const patched = esmEntryOf(await readJson(installedPath(pkg)).catch(() => ({})));
    if (patched) {
      await vm.fs.writeFile(installedPath(pkg), JSON.stringify(patched));
    }
  }
}

async function syncFramework(app) {
  for (const { pkg, bin, args } of syncStepsOf(app)) {
    const installed = await readJson(installedPath(pkg));
    const entry = typeof installed.bin === 'string' ? installed.bin : installed.bin[bin];
    await (await run('node', [`${APP_DIR}/node_modules/${pkg}/${entry}`, ...args], APP_DIR)).exit;
  }
}

async function afterInstall() {
  const app = await readJson(`${APP_DIR}/package.json`);
  await useEsmEntries();
  await syncFramework(app);
}

async function restoreDeps(bytes) {
  await vm.restore(bytes, { mountPoint: NODE_MODULES });
  await syncFramework(await readJson(`${APP_DIR}/package.json`));
}

async function keepDeps(key) {
  const bytes = await vm.snapshot(NODE_MODULES, { exclude: DEV_CACHES });
  await deps.save(key, bytes);
  log(`\nkept ${Math.round(bytes.byteLength / 1024 / 1024)} MB of dependencies\n`);
}

const lockOf = (files) => files[NPM_LOCKFILE] && new TextDecoder().decode(files[NPM_LOCKFILE]);

function keepAppPrefix() {
  const kept = new Set();
  vm.on('port', (port) => {
    if (port === EDITOR_PORT || kept.has(port)) {
      return;
    }
    kept.add(port);
    vm.internal.setKeepPrefixPorts([...kept]);
  });
}

async function startFeega(room) {
  const ready = new Promise((resolve) => vm.on('server-ready', (port, url) => port === EDITOR_PORT && resolve(url)));
  await run('node', [`${FEEGA_DIR}/cli.cjs`, APP_DIR, '--port', String(EDITOR_PORT), '--no-open'], APP_DIR, { ...FEEGA_ENV, FEEGA_CLOUD_REPO: opened.repo, FEEGA_CLOUD_REF: opened.ref || 'HEAD', FEEGA_CLOUD_ROOM: room, FEEGA_CLOUD_URL: location.origin });
  editor.src = framedPreviewOf(await ready);
}

async function open(input, { room = '' } = {}) {
  const { repo, ref } = repoOf(input);
  enter(Phase.Fetching);
  const booted = Vivari.boot();
  const feegaFiles = json('/api/feega');
  const { files, commit } = await json(`/api/repo?repo=${encodeURIComponent(repo)}&ref=${encodeURIComponent(ref)}`);
  opened = { repo, ref, commit };
  mounted = installable(files);
  original = textByPath(mounted);
  const key = await depKeyOf(lockOf(mounted), PATCHES_VERSION);
  const cached = key ? deps.lookup(key) : Promise.resolve(null);

  enter(Phase.Booting);
  vm = await booted;
  vm.attachPreview(editor);

  await vm.mount(treeOf(bytesByPath(await feegaFiles)), { mountPoint: FEEGA_DIR });
  const served = sveltekitInVm(nextInVm(mounted));
  if (served.prefix === PrefixKept.Yes) {
    keepAppPrefix();
  }
  await vm.mount(treeOf(served.files), { mountPoint: APP_DIR });

  const hit = await cached;
  if (hit) {
    enter(Phase.Restoring);
    log(`dependencies from the ${hit.source} cache\n`);
    await restoreDeps(hit.bytes);
  } else {
    enter(Phase.Installing);
    await install();
    await afterInstall();
  }
  original[NPM_LOCKFILE] = await vm.fs.readFile(`${APP_DIR}/${NPM_LOCKFILE}`, 'utf-8');

  Object.entries(original).forEach(([path, content]) => writes.took(path, content));
  const socket = joinRoom(repo, ref);
  if (room) {
    socket.addEventListener('open', () => socket.send(JSON.stringify({ kind: 'sync' })));
  }
  enter(Phase.Starting);
  const { id } = await json(`/api/room?${new URLSearchParams({ repo, ref })}`);
  await startFeega(id);
  enter(Phase.Ready);
  if (key && !hit) {
    keepDeps(key).catch((error) => log(`\nkeeping dependencies: ${error}\n`));
  }
  $('export').disabled = false;
  $('local').disabled = false;
  $('pull').disabled = account.signIn !== SignIn.SignedIn;
}

const tellEditor = () => window.feegaCloud.room && editor.contentWindow?.postMessage({ kind: PEERS, peers: othersOf(window.feegaCloud.room) }, location.origin);

function showRoom(room) {
  window.feegaCloud.room = room;
  $('people').replaceChildren(...room.peers.map((p) => Object.assign(document.createElement('span'), { className: 'avatar', textContent: p.name[0], title: p.userId === room.self ? `${p.name} (you)` : p.name })));
  $('editing').textContent = editingOf(room).join(' · ');
  const computer = room.peers.find((p) => p.role === COMPUTER);
  $('computer').textContent = computer ? `connected: ${computer.name}` : 'waiting for your computer…';
  tellEditor();
}

const writes = writesLedger();

async function takeWrite({ from, path, content }) {
  writes.took(path, content);
  await vm.fs.writeFile(`${APP_DIR}/${path}`, content);
  log(`\n${from} wrote ${path}\n`);
}

async function shareWrites(socket) {
  const others = (window.feegaCloud.room?.peers.length ?? 0) > 1;
  if (!others || socket.readyState !== WebSocket.OPEN) {
    return;
  }

  const now = await current();
  for (const [path, content] of Object.entries(now)) {
    if (shared(path) && writes.isNew(path, content)) {
      socket.send(JSON.stringify({ kind: 'write', path, content }));
    }
  }
}

function linkBack(repo, ref) {
  const open = location.pathname === OPEN_PATH ? location.pathname + location.search : `${OPEN_PATH}?${new URLSearchParams({ repo, ref })}`;
  return `/auth/github?${new URLSearchParams({ next: open })}`;
}

const REFUSAL_ACTIONS = {
  unavailable: () => ({ textContent: 'retry', href: location.href }),
  default: (repo, ref) => ({ textContent: 'sign in', href: linkBack(repo, ref) })
};

function showRefused(message, repo, ref, reason) {
  const action = REFUSAL_ACTIONS[reason] ?? REFUSAL_ACTIONS.default;
  Object.assign($('refused'), { textContent: message, hidden: false });
  Object.assign($('join'), { ...action(repo, ref), hidden: false });
}

function joinRoom(repo, ref) {
  const scheme = location.protocol === 'https:' ? 'wss' : 'ws';
  const socket = new WebSocket(`${scheme}://${location.host}/room?${new URLSearchParams({ repo, ref })}`);
  const refused = ({ message, reason }) => showRefused(message, repo, ref, reason);
  const fromRoom = { [PEERS]: showRoom, write: takeWrite, refused };
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    fromRoom[message.kind]?.(message);
  });
  setInterval(() => shareWrites(socket).catch((error) => log(`\nsharing edits: ${error}\n`)), SHARE_EVERY_MS);
  window.addEventListener('message', (event) => {
    if (event.source !== editor.contentWindow || event.data?.kind !== SELECTED || socket.readyState !== WebSocket.OPEN) {
      return;
    }
    socket.send(JSON.stringify({ kind: 'select', selection: selectionOf(event.data.at) }));
  });

  return socket;
}

async function current() {
  const { files } = await vm.export(APP_DIR, { exclude: BUILD_OUTPUT });
  return textByPath(nextOutOfVm(sveltekitOutOfVm(Object.fromEntries(files.map((f) => [f.path, f.contents]))), mounted));
}

async function download() {
  const patch = patchOf(original, await current());
  window.feegaCloud.patch = patch;

  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([patch], { type: 'text/x-diff' }));
  link.download = 'feega.patch';
  link.click();
}

window.feegaCloud.open = (input, link) => open(input, link).catch((error) => {
  enter(Phase.Failed);
  log(`${error.stack ?? error}\n`);
});

async function openPull() {
  $('pull').disabled = true;
  const now = await current();
  const files = changesOf(original, now);
  if (!Object.keys(files).length) {
    $('pull').disabled = false;
    return log('\nnothing changed yet\n');
  }

  const response = await fetch('/api/pull', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...opened, files, patch: patchOf(original, now) })
  });
  $('pull').disabled = false;
  if (!response.ok) {
    return log(`\npull request failed: ${await refusal(response)}\n`);
  }

  const { url } = await response.json();
  Object.assign($('pr'), { href: url, textContent: url.replace('https://github.com/', ''), hidden: false });
}

async function loadAccount() {
  account = await json('/api/me');
  window.feegaCloud.account = account;
  $('pull').hidden = account.signIn !== SignIn.SignedIn;
}

async function showConnect() {
  const response = await fetch(`/api/connect?${new URLSearchParams({ repo: opened.repo, ref: opened.ref })}`);
  if (!response.ok) {
    return showRefused(await response.text(), opened.repo, opened.ref, response.status === HTTP_UNAVAILABLE ? 'unavailable' : undefined);
  }

  const { code } = await response.json();
  $('command').textContent = `FEEGA_CLOUD_URL=${location.origin} npx feega connect ${code}`;
  $('connect').showModal();
}

function base64Of(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += BASE64_CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + BASE64_CHUNK));
  }

  return btoa(binary);
}

const readable = (path, bytes) => (TEXT_ASSET.test(path) ? new TextDecoder().decode(bytes) : bytes);

const encoded = (content) => base64Of(typeof content === 'string' ? new TextEncoder().encode(content) : content);

const tellPreview = (answer) => editor.contentWindow?.postMessage({ kind: ClientPreviewKind.Answer, ...answer }, location.origin);

async function builtFiles() {
  const plan = buildPlanOf(await readJson(`${APP_DIR}/package.json`), original);
  if (plan.error) {
    throw new Error(plan.error);
  }

  const [command, ...args] = plan.command;
  const code = await (await run(command, args, APP_DIR)).exit;
  if (code !== 0) {
    throw new Error(`the build exited with ${code}, see the log`);
  }

  const { files } = await vm.export(`${APP_DIR}/${plan.outDir}`);
  const upload = uploadOf(Object.fromEntries(files.map((f) => [f.path, readable(f.path, f.contents)])));
  return Object.fromEntries(Object.entries(upload).map(([path, content]) => [path, encoded(content)]));
}

async function publishPreview({ days }) {
  const files = await builtFiles();
  const response = await fetch('/api/previews', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ repo: opened.repo, days, files }) });
  if (!response.ok) {
    throw new Error(await response.text());
  }

  tellPreview({ preview: await response.json() });
}

async function revokePreview({ id }) {
  const response = await fetch(`/api/previews?${new URLSearchParams({ id })}`, { method: 'DELETE' });
  tellPreview(response.ok ? {} : { error: await response.text() });
}

const previewAsks = { [ClientPreviewKind.Ask]: publishPreview, [ClientPreviewKind.Revoke]: revokePreview };

window.addEventListener('message', (event) => {
  const ask = previewAsks[event.data?.kind];
  if (event.source !== editor.contentWindow || !ask) {
    return;
  }

  ask(event.data).catch((error) => tellPreview({ error: error.message }));
});

$('export').addEventListener('click', download);
$('local').addEventListener('click', () => showConnect().catch((error) => log(`\nconnect: ${error}\n`)));
$('copy').addEventListener('click', () => navigator.clipboard.writeText($('command').textContent));
editor.addEventListener('load', tellEditor);
$('pull').addEventListener('click', () => openPull().catch((error) => log(`\n${error}\n`)));
loadAccount().catch((error) => log(`\naccount: ${error}\n`));
