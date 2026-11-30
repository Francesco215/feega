import { afterEach, describe, expect, it } from 'vitest';
import { tmpdir } from 'node:os';
import type { Server } from 'node:http';
import { cookieApp, listen, oauthApp, provider, SESSION } from '../../test/fixtures/auth-apps/apps';
import { devProxy } from './dev-proxy';

const open: Array<{ close: () => void }> = [];

afterEach(() => open.splice(0).forEach((s) => s.close()));

async function serve(server: Server): Promise<string> {
  open.push(server);
  return listen(server);
}

async function proxied(upstream: string) {
  const proxy = await devProxy(upstream, tmpdir());
  open.push(proxy);
  return new URL(proxy.url).origin;
}

const noFollow = { redirect: 'manual' } as const;

describe('devProxy with an app behind a login', () => {
  it('the session cookie is stored for the preview, not for the app host', async () => {
    const preview = await proxied(await serve(cookieApp()));

    const login = await fetch(`${preview}/login`, { ...noFollow, method: 'POST', headers: { origin: preview } });

    expect(login.status).toBe(302);
    expect(login.headers.get('set-cookie')).toBe(`${SESSION}=ok; Path=/; HttpOnly; SameSite=None; Secure`);
  });

  it('a redirect to the app origin stays in the preview', async () => {
    const preview = await proxied(await serve(cookieApp()));

    const home = await fetch(`${preview}/`, noFollow);

    expect(home.headers.get('location')).toBe(`${preview}/login`);
  });

  it('a form posted from the preview passes the app same-origin check', async () => {
    const preview = await proxied(await serve(cookieApp()));

    const login = await fetch(`${preview}/login`, { ...noFollow, method: 'POST', headers: { origin: preview, referer: `${preview}/login` } });

    expect(login.status).toBe(302);
  });

  it('logging out in the app expires the preview cookie', async () => {
    const preview = await proxied(await serve(cookieApp()));

    const logout = await fetch(`${preview}/logout`, { ...noFollow, method: 'POST', headers: { origin: preview, cookie: `${SESSION}=ok` } });

    expect(logout.headers.get('set-cookie')).toBe(`${SESSION}=; Path=/; Max-Age=0; SameSite=None; Secure`);
  });

  it('a redirect to a login provider leaves the provider return address untouched', async () => {
    const auth = await serve(provider());
    const app = await serve(oauthApp(auth));
    const preview = await proxied(app);

    const leave = await fetch(`${preview}/auth`, noFollow);

    expect(leave.headers.get('location')).toBe(`${auth}/authorize?redirect_uri=${encodeURIComponent(`${app}/callback`)}`);
  });
});
