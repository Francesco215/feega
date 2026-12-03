import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isRedirect } from '@sveltejs/kit';

const held = vi.hoisted(() => ({ store: null as unknown as import('$lib/server/mcp/oauth-store').OAuthStore }));
vi.mock('$lib/server/mcp/oauth-db', () => ({ dbOAuthStore: new Proxy({}, { get: (_t, key) => (held.store as never)[key] }) }));

import { memoryOAuthStore } from '$lib/server/testing/memory-oauth-store';
import { registerClient, exchange } from '$lib/server/mcp/oauth';
import { actions, load } from './+page.server';

const ORIGIN = 'https://oh.feega.app';
const CALLBACK = 'https://claude.ai/api/mcp/auth_callback';
const VERIFIER = 'v'.repeat(64);
const CHALLENGE = createHash('sha256').update(VERIFIER).digest('base64url');
const signedIn = { safeGetSession: async () => ({ session: { access_token: 'jwt' }, user: { id: 'u1', email: 'a@b.co' } }) };
const signedOut = { safeGetSession: async () => ({ session: null, user: null }) };

let clientId: string;

const query = (over: Record<string, string> = {}) =>
  new URLSearchParams({ response_type: 'code', client_id: clientId, redirect_uri: CALLBACK, code_challenge: CHALLENGE, code_challenge_method: 'S256', state: 'st', resource: `${ORIGIN}/mcp`, ...over });

const urlOf = (over?: Record<string, string>) => new URL(`${ORIGIN}/oauth/authorize?${query(over)}`);

const decide = (name: 'allow' | 'deny', over?: Record<string, string>, locals: object = signedIn) =>
  (actions[name] as any)({ request: new Request(`${ORIGIN}/oauth/authorize`, { method: 'POST', body: query(over) }), url: new URL(`${ORIGIN}/oauth/authorize`), locals });

beforeEach(async () => {
  held.store = memoryOAuthStore();
  const registered = await registerClient(held.store, { client_name: 'Claude', redirect_uris: [CALLBACK] }, 1);
  clientId = (registered as { client_id: string }).client_id;
});

describe('/oauth/authorize', () => {
  it('sends a signed-out visitor to sign in and back to this exact request', async () => {
    const url = urlOf();
    const error: any = await (load as any)({ url, locals: signedOut }).catch((e: unknown) => e);

    expect(isRedirect(error)).toBe(true);
    expect(error.location).toBe(`/login?next=${encodeURIComponent(`${url.pathname}${url.search}`)}`);
  });

  it('shows the client name and the signed-in email on the consent screen', async () => {
    const data: any = await (load as any)({ url: urlOf(), locals: signedIn });

    expect(data).toMatchObject({ clientName: 'Claude', email: 'a@b.co', failure: null });
    expect(data.fields.client_id).toBe(clientId);
  });

  it('shows an error page, not a redirect, for an unregistered callback', async () => {
    const data: any = await (load as any)({ url: urlOf({ redirect_uri: 'https://evil.example/cb' }), locals: signedIn });

    expect(data.failure).toMatch(/redirect/i);
  });

  it('bounces a protocol error back to the client callback', async () => {
    const error: any = await (load as any)({ url: urlOf({ code_challenge_method: 'plain' }), locals: signedIn }).catch((e: unknown) => e);

    expect(isRedirect(error)).toBe(true);
    expect(error.location).toContain(CALLBACK);
    expect(error.location).toContain('error=invalid_request');
  });

  it('allow redirects to the callback with a code that the token endpoint accepts', async () => {
    const error: any = await decide('allow').catch((e: unknown) => e);
    const redirect = new URL(error.location);
    const issued: any = await exchange(held.store, ORIGIN, new URLSearchParams({ grant_type: 'authorization_code', code: redirect.searchParams.get('code') as string, client_id: clientId, redirect_uri: CALLBACK, code_verifier: VERIFIER }), Math.floor(Date.now() / 1000));

    expect(redirect.searchParams.get('state')).toBe('st');
    expect(issued.access_token).toMatch(/^fmcp_a_/);
  });

  it('deny redirects with access_denied and issues nothing', async () => {
    const error: any = await decide('deny').catch((e: unknown) => e);

    expect(error.location).toContain('error=access_denied');
    expect(error.location).not.toContain('code=');
  });

  it('allow without a session issues nothing', async () => {
    const result: any = await decide('allow', undefined, signedOut);

    expect(result.status).toBe(401);
  });

  it('allow re-checks the callback: a tampered form cannot send a code elsewhere', async () => {
    const result: any = await decide('allow', { redirect_uri: 'https://evil.example/cb' }).catch((e: unknown) => e);

    expect(isRedirect(result)).toBe(false);
    expect(result.status).toBe(400);
  });
});
