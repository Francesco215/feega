import { randomBytes } from 'node:crypto';
import { posix } from 'node:path';

const DAY_MS = 24 * 60 * 60 * 1000;
export const PREVIEW_DAYS = [1, 7, 30];
const ID_BYTES = 9;
const META = 'meta.json';
const SITE = 'site';
const ID = /^[\w-]+$/;
const DROPPED = [/\.map$/, /(^|\/)\.env(\.|$)/];

export type Bucket = {
  put: (path: string, bytes: Uint8Array) => Promise<void>;
  get: (path: string) => Promise<Uint8Array | null>;
  remove: (paths: string[]) => Promise<void>;
};

type Meta = { owner: string; repo: string; expiresAt: number; files: string[] };

export type PreviewAsk = { owner: string; repo: string; days: number; files: Record<string, string> };

const kept = (path: string) => !DROPPED.some((rule) => rule.test(path));

function inside(path: string): string | null {
  const normal = posix.normalize(path).replace(/^\/+/, '');

  return normal.startsWith('..') || !normal ? null : normal;
}

export function previewStoreOf(bucket: Bucket) {
  const metaPath = (id: string) => `${id}/${META}`;
  const sitePath = (id: string, path: string) => `${id}/${SITE}/${path}`;

  async function meta(id: string): Promise<Meta | null> {
    if (!ID.test(id)) {
      return null;
    }

    const bytes = await bucket.get(metaPath(id));
    return bytes ? JSON.parse(new TextDecoder().decode(bytes)) : null;
  }

  async function save({ owner, repo, days, files }: PreviewAsk, now = Date.now()) {
    if (!PREVIEW_DAYS.includes(days)) {
      throw new Error(`a client preview lasts ${PREVIEW_DAYS.join(', ')} days`);
    }

    const id = randomBytes(ID_BYTES).toString('base64url');
    const stored = Object.entries(files).flatMap(([path, base64]) => {
      const safe = inside(path);
      return safe && kept(safe) ? [[safe, base64] as const] : [];
    });
    await Promise.all(stored.map(([path, base64]) => bucket.put(sitePath(id, path), Buffer.from(base64, 'base64'))));

    const expiresAt = now + days * DAY_MS;
    const record: Meta = { owner, repo, expiresAt, files: stored.map(([path]) => path) };
    await bucket.put(metaPath(id), new TextEncoder().encode(JSON.stringify(record)));

    return { id, expiresAt };
  }

  async function file(id: string, path: string): Promise<Uint8Array | null> {
    const safe = inside(path);
    if (!safe || !(await meta(id))) {
      return null;
    }

    return bucket.get(sitePath(id, safe));
  }

  async function revoke(id: string, owner: string): Promise<boolean> {
    const record = await meta(id);
    if (record?.owner !== owner) {
      return false;
    }

    await bucket.remove([...record.files.map((path) => sitePath(id, path)), metaPath(id)]);
    return true;
  }

  return { save, file, meta, revoke };
}

export type PreviewStore = ReturnType<typeof previewStoreOf>;

const ROOT_ATTR = /((?:src|href|action)=["'])\/(?!\/)/g;
const ROOT_URL = /(url\(\s*["']?)\/(?!\/)/g;
const REBASED: Record<string, RegExp[]> = { 'text/html': [ROOT_ATTR, ROOT_URL], 'text/css': [ROOT_URL] };

export function rebased(text: string, type: string, base: string): string {
  const rules = REBASED[type] ?? [];

  return rules.reduce((out, rule) => out.replace(rule, `$1${base}`), text);
}
