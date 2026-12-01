import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';

const DAY_MS = 24 * 60 * 60 * 1000;
export const PREVIEW_DAYS = [1, 7, 30];
const ID_BYTES = 9;
const META = 'meta.json';
const SITE = 'site';
const ID = /^[\w-]+$/;
const DROPPED = [/\.map$/, /(^|\/)\.env(\.|$)/];

const signOf = (body, secret) => createHmac('sha256', secret).update(body).digest('base64url');

export const previewTokenOf = (id, expiresAt, secret) => `${expiresAt}.${signOf(`${id}.${expiresAt}`, secret)}`;

export function tokenExpiry(id, token, secret, now = Date.now()) {
  const [stamp = '', sign = ''] = String(token ?? '').split('.');
  const expected = Buffer.from(signOf(`${id}.${stamp}`, secret));
  const given = Buffer.from(sign);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return null;
  }

  const expiresAt = Number(stamp);
  return expiresAt > now ? expiresAt : null;
}

const kept = (path) => !DROPPED.some((rule) => rule.test(path));

export function previewStore(root) {
  const siteOf = (id) => join(root, id, SITE);

  async function save({ owner, repo, days, files }, now = Date.now()) {
    if (!PREVIEW_DAYS.includes(days)) {
      throw new Error(`a client preview lasts ${PREVIEW_DAYS.join(', ')} days`);
    }

    const id = randomBytes(ID_BYTES).toString('base64url');
    const site = siteOf(id);
    for (const [path, base64] of Object.entries(files).filter(([path]) => kept(path))) {
      const file = resolve(site, path);
      if (!file.startsWith(site + sep)) {
        continue;
      }
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, Buffer.from(base64, 'base64'));
    }

    const expiresAt = now + days * DAY_MS;
    await writeFile(join(root, id, META), JSON.stringify({ owner, repo, expiresAt }));
    return { id, expiresAt };
  }

  async function meta(id) {
    if (!ID.test(id)) {
      return null;
    }

    return JSON.parse(await readFile(join(root, id, META), 'utf8').catch(() => 'null'));
  }

  async function file(id, path) {
    if (!(await meta(id))) {
      return null;
    }

    const site = siteOf(id);
    const full = resolve(site, path);
    if (!full.startsWith(site + sep)) {
      return null;
    }

    return readFile(full).catch(() => null);
  }

  async function revoke(id, owner) {
    if ((await meta(id))?.owner !== owner) {
      return false;
    }

    await rm(join(root, id), { recursive: true, force: true });
    return true;
  }

  return { save, file, meta, revoke };
}
