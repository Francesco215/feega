import { extname } from 'node:path';
import type { PreviewStore } from './previews';
import { REBASED_TYPES, rebased } from './previews';
import { tokenExpiry } from './signed';

enum Http {
  Ok = 200,
  Found = 302,
  Forbidden = 403,
  NotFound = 404
}

export const PREVIEW_COOKIE = 'feega_preview';
const TOKEN_PARAM = 't';
const INDEX = 'index.html';
const HTML = 'text/html';
const EXPIRED = 'This preview link expired or is not valid. Ask for a new one.';
const GONE = 'This preview is no longer available.';

const TYPES: Record<string, string> = {
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.html': HTML,
  '.css': 'text/css',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain'
};

const PREVIEW_HEADERS = {
  'content-security-policy': 'sandbox allow-scripts allow-forms allow-popups allow-modals',
  'x-content-type-options': 'nosniff',
  'cache-control': 'private, no-store',
  'x-robots-tag': 'noindex'
};

export type PreviewAsk = { store: PreviewStore; secret: string; id: string; pathname: string; search: URLSearchParams; cookie: string | undefined; now?: number };

const answer = (status: Http, body: BodyInit | null, headers: Record<string, string> = {}) => new Response(body, { status, headers: { ...PREVIEW_HEADERS, ...headers } });

const page = (status: Http, message: string) =>
  answer(status, `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Feega preview</title><body style="font:16px system-ui;display:grid;place-items:center;height:100vh;margin:0;background:#111;color:#eee"><p>${message}</p></body>`, { 'content-type': HTML });

export const previewCookieOf = (id: string, token: string) => `${PREVIEW_COOKIE}=${token}; Path=/p/${id}; HttpOnly; Secure; SameSite=None`;

export async function servePreview({ store, secret, id, pathname, search, cookie, now = Date.now() }: PreviewAsk): Promise<Response> {
  const found = await store.meta(id);
  if (!found) {
    return page(Http.NotFound, GONE);
  }

  const root = `/p/${id}/`;
  const given = search.get(TOKEN_PARAM);
  if (given !== null) {
    return tokenExpiry(id, given, secret) ? answer(Http.Found, null, { location: root, 'set-cookie': previewCookieOf(id, given) }) : page(Http.Forbidden, EXPIRED);
  }

  const path = decodeURIComponent(pathname.slice(root.length));
  const asset = extname(path) !== '';
  const allowed = asset ? now < (found.expiresAt ?? 0) : tokenExpiry(id, cookie, secret);
  if (!allowed) {
    return page(asset ? Http.NotFound : Http.Forbidden, asset ? GONE : EXPIRED);
  }

  if (pathname === `/p/${id}`) {
    return answer(Http.Found, null, { location: root });
  }

  const file = (await store.file(id, path || INDEX)) ?? (asset ? null : await store.file(id, INDEX));
  if (!file) {
    return answer(Http.NotFound, 'not found', { 'content-type': TYPES['.txt'] });
  }

  const type = asset ? (TYPES[extname(path)] ?? 'application/octet-stream') : HTML;
  const body = REBASED_TYPES.has(type) ? rebased(new TextDecoder().decode(file), type, root) : file;
  return answer(Http.Ok, body as BodyInit, { 'content-type': type });
}
