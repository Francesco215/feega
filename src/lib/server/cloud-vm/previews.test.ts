import { describe, expect, it } from 'vitest';
import { previewStoreOf, rebased, type Bucket } from './previews';

const DAY_MS = 86_400_000;
const html = Buffer.from('<p>hi</p>').toString('base64');

function memoryBucket(): Bucket {
  const objects = new Map<string, Uint8Array>();

  return {
    put: async (path, bytes) => void objects.set(path, bytes),
    get: async (path) => objects.get(path) ?? null,
    remove: async (paths) => paths.forEach((path) => objects.delete(path))
  };
}

describe('the preview store', () => {
  it('serves the stored files, never outside the preview, and nothing once revoked by its owner', async () => {
    const store = previewStoreOf(memoryBucket());
    const { id, expiresAt } = await store.save({ owner: 'u1', repo: 'ada/app', days: 7, files: { 'index.html': html } }, 0);

    expect(expiresAt).toBe(7 * DAY_MS);
    expect(new TextDecoder().decode((await store.file(id, 'index.html')) ?? undefined)).toBe('<p>hi</p>');
    expect(await store.file(id, '../meta.json')).toBeNull();
    expect(await store.file(id, 'missing.js')).toBeNull();
    expect(await store.revoke(id, 'u2')).toBe(false);
    expect(await store.revoke(id, 'u1')).toBe(true);
    expect(await store.file(id, 'index.html')).toBeNull();
  });

  it('accepts only 1, 7 or 30 days and never stores source maps or env files', async () => {
    const store = previewStoreOf(memoryBucket());
    await expect(store.save({ owner: 'u1', repo: 'a/b', days: 365, files: { 'index.html': html } })).rejects.toThrow();

    const { id } = await store.save({ owner: 'u1', repo: 'a/b', days: 1, files: { 'index.html': html, 'a.js.map': html, '.env': html } });
    expect(await store.file(id, 'a.js.map')).toBeNull();
    expect(await store.file(id, '.env')).toBeNull();
  });
});

describe('rebased', () => {
  it('points root URLs in HTML and CSS at the preview, and leaves protocol-relative ones', () => {
    expect(rebased('<script src="/a.js"></script><a href="//cdn/x">', 'text/html', '/p/1/')).toBe('<script src="/p/1/a.js"></script><a href="//cdn/x">');
    expect(rebased('b{background:url(/i.png)}', 'text/css', '/p/1/')).toBe('b{background:url(/p/1/i.png)}');
    expect(rebased('fetch("/api")', 'text/javascript', '/p/1/')).toBe('fetch("/api")');
  });
});
