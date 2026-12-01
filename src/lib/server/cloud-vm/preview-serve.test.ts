import { describe, expect, it } from 'vitest';
import { previewStoreOf, type Bucket } from './previews';
import { servePreview } from './preview-serve';
import { previewTokenOf } from './signed';

const SECRET = 's';

function memoryBucket(): Bucket {
  const objects = new Map<string, Uint8Array>();
  return { put: async (p, b) => void objects.set(p, b), get: async (p) => objects.get(p) ?? null, remove: async (ps) => ps.forEach((p) => objects.delete(p)) };
}

async function published() {
  const store = previewStoreOf(memoryBucket());
  const b64 = (s: string) => Buffer.from(s).toString('base64');
  const { id, expiresAt } = await store.save({ owner: 'u1', repo: 'ada/site', days: 1, files: { 'index.html': b64('<script src="/a.js"></script>'), 'a.js': b64('x()') } }, Date.now());

  return { store, id, token: previewTokenOf(id, expiresAt, SECRET) };
}

const ask = (store: ReturnType<typeof previewStoreOf>, id: string, path: string, search = '', cookie?: string) =>
  servePreview({ store, secret: SECRET, id, pathname: path ? `/p/${id}/${path}` : `/p/${id}`, search: new URLSearchParams(search), cookie });

describe('servePreview', () => {
  it('moves the bare preview URL to its root, so relative asset URLs resolve inside it', async () => {
    const { store, id, token } = await published();
    const response = await ask(store, id, '', '', token);

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(`/p/${id}/`);
  });

  it('trades the link token for a cookie scoped to the preview and lands on its root', async () => {
    const { store, id, token } = await published();
    const response = await ask(store, id, '', `t=${token}`);

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(`/p/${id}/`);
    expect(response.headers.get('set-cookie')).toContain(`Path=/p/${id}`);
    expect(response.headers.get('set-cookie')).toContain('HttpOnly');
  });

  it('serves the rebased page in a sandbox, and SPA routes fall back to index.html', async () => {
    const { store, id, token } = await published();
    const page = await ask(store, id, 'pricing', '', token);

    expect(await page.text()).toBe(`<script src="/p/${id}/a.js"></script>`);
    expect(page.headers.get('content-security-policy')).toContain('sandbox');
    expect(await (await ask(store, id, 'a.js', '', token)).text()).toBe('x()');
    expect((await ask(store, id, 'missing.js', '', token)).status).toBe(404);
  });

  it('refuses without a valid token, and says gone for an unknown preview', async () => {
    const { store, id, token } = await published();

    expect((await ask(store, id, '', '')).status).toBe(403);
    expect((await ask(store, id, '', `t=${token}x`)).status).toBe(403);
    expect((await ask(store, 'nope', '', `t=${token}`)).status).toBe(404);
  });
});
