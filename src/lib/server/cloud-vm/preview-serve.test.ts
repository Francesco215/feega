import { describe, expect, it } from 'vitest';
import { previewStoreOf } from './previews';
import { uploaded } from './memory-bucket';
import { servePreview } from './preview-serve';
import { previewTokenOf } from './signed';

const SECRET = 's';

async function published() {
  const { store, id } = await uploaded({ 'index.html': '<script src="/a.js"></script>', 'a.js': 'x()' }, { days: 1 });
  const { expiresAt } = await store.finish(id, 'u1');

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

  it('serves assets to the sandboxed page, which sends no cookie, until the preview expires', async () => {
    const { store, id } = await published();
    const asset = (now: number) => servePreview({ store, secret: SECRET, id, pathname: `/p/${id}/a.js`, search: new URLSearchParams(), cookie: undefined, now });

    expect(await (await asset(Date.now())).text()).toBe('x()');
    expect((await asset(Date.now() + 2 * 86_400_000)).status).toBe(404);
    expect((await ask(store, id, 'pricing', '')).status).toBe(403);
  });

  it('refuses without a valid token, and says gone for an unknown preview', async () => {
    const { store, id, token } = await published();

    expect((await ask(store, id, '', '')).status).toBe(403);
    expect((await ask(store, id, '', `t=${token}x`)).status).toBe(403);
    expect((await ask(store, 'nope', '', `t=${token}`)).status).toBe(404);
  });
});
