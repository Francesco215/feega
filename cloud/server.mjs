import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { untar } from './untar.mjs';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const CORE = join(HERE, 'node_modules/@vivari/core/dist');
const PUBLIC = join(HERE, 'public');
const VENDOR = join(HERE, 'vendor');
const FEEGA = resolve(HERE, process.env.FEEGA_DIST ?? '../npx/dist');
const PORT = Number(process.env.PORT ?? 4700);
const MAX_REPO_BYTES = 40 * 1024 * 1024;
const SKIPPED_DIRS = new Set(['node_modules', '.git', '.svelte-kit', '.next', 'dist']);
const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;
const HTTP_BAD_GATEWAY = 502;

const TYPES = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.svg': 'image/svg+xml'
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
  { prefix: '/', root: PUBLIC }
];

const REPO = /^([\w.-]+)\/([\w.-]+)$/;

function send(res, status, body, type = 'text/plain') {
  res.writeHead(status, { ...ISOLATION, 'Content-Type': type });
  res.end(body);
}

function fileOf(path) {
  if (path === '/sw.js') {
    return join(CORE, 'assets/sw.js');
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

async function repoFiles(repo, ref) {
  const response = await fetch(`https://codeload.github.com/${repo}/tar.gz/${ref}`);
  if (!response.ok) {
    throw new Error(`GitHub answered ${response.status} for ${repo}@${ref}`);
  }

  const packed = Buffer.from(await response.arrayBuffer());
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

async function api(url, res) {
  if (url.pathname === '/api/feega') {
    return send(res, HTTP_OK, JSON.stringify(await filesUnder(FEEGA)), TYPES['.json']);
  }

  const repo = url.searchParams.get('repo') ?? '';
  if (!REPO.test(repo)) {
    return send(res, HTTP_BAD_REQUEST, 'repo must look like owner/name');
  }

  try {
    const files = await repoFiles(repo, url.searchParams.get('ref') || 'HEAD');
    send(res, HTTP_OK, JSON.stringify(files), TYPES['.json']);
  } catch (error) {
    send(res, HTTP_BAD_GATEWAY, error.message);
  }
}

async function serve(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    return api(url, res);
  }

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

http.createServer(serve).listen(PORT, () => console.log(`feega cloud prototype on http://localhost:${PORT}`));
