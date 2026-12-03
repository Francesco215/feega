import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { memoryOAuthStore } from '$lib/server/testing/memory-oauth-store';
import { authorizeError, completeAuthorize, exchange, registerClient, revoke, verifyAccess, type AuthorizeParams } from './oauth';

const ORIGIN = 'https://oh.feega.app';
const RESOURCE = `${ORIGIN}/mcp`;
const CLAUDE_CALLBACK = 'https://claude.ai/api/mcp/auth_callback';
const VERIFIER = 'v'.repeat(64);
const CHALLENGE = createHash('sha256').update(VERIFIER).digest('base64url');
const NOW = 1_000_000;
const HOUR_S = 3600;
const CODE_TTL_S = 600;

let store: ReturnType<typeof memoryOAuthStore>;

const register = async (redirect = CLAUDE_CALLBACK) => {
  const result = await registerClient(store, { client_name: 'Claude', redirect_uris: [redirect], token_endpoint_auth_method: 'none' }, NOW);
  if (!('client_id' in result)) {
    throw new Error('registration failed');
  }

  return result.client_id;
};

const paramsOf = (clientId: string, over: Partial<AuthorizeParams> = {}): AuthorizeParams => ({
  clientId,
  redirectUri: CLAUDE_CALLBACK,
  challenge: CHALLENGE,
  challengeMethod: 'S256',
  responseType: 'code',
  resource: RESOURCE,
  state: 'xyz',
  ...over
});

const codeOf = async (clientId: string) => {
  const redirect = await completeAuthorize(store, paramsOf(clientId), { userId: 'u1', now: NOW });

  return new URL(redirect).searchParams.get('code') as string;
};

const form = (fields: Record<string, string>) => new URLSearchParams(fields);

const tokens = async (clientId: string) => {
  const code = await codeOf(clientId);
  const result = await exchange(store, ORIGIN, form({ grant_type: 'authorization_code', code, client_id: clientId, redirect_uri: CLAUDE_CALLBACK, code_verifier: VERIFIER, resource: RESOURCE }), NOW);
  if (!('access_token' in result)) {
    throw new Error(`exchange failed: ${JSON.stringify(result)}`);
  }

  return result;
};

beforeEach(() => {
  store = memoryOAuthStore();
});

describe('dynamic client registration', () => {
  it('registers a public client with its https callback', async () => {
    const result = await registerClient(store, { client_name: 'Claude', redirect_uris: [CLAUDE_CALLBACK] }, NOW);

    expect(result).toMatchObject({ client_name: 'Claude', redirect_uris: [CLAUDE_CALLBACK], token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'] });
    expect(await store.client((result as { client_id: string }).client_id)).not.toBeNull();
  });

  it('allows a loopback http callback for local inspectors', async () => {
    expect(await registerClient(store, { redirect_uris: ['http://localhost:6274/oauth/callback'] }, NOW)).toHaveProperty('client_id');
  });

  it('refuses a plain http callback on a public host', async () => {
    expect(await registerClient(store, { redirect_uris: ['http://evil.example/cb'] }, NOW)).toMatchObject({ error: 'invalid_redirect_uri' });
  });

  it('refuses a registration without callbacks', async () => {
    expect(await registerClient(store, { client_name: 'x' }, NOW)).toMatchObject({ error: 'invalid_client_metadata' });
  });

  it('refuses a client that asks for a secret method', async () => {
    expect(await registerClient(store, { redirect_uris: [CLAUDE_CALLBACK], token_endpoint_auth_method: 'client_secret_basic' }, NOW)).toMatchObject({ error: 'invalid_client_metadata' });
  });
});

describe('authorization request', () => {
  it('accepts a registered client with its exact callback and S256', async () => {
    const id = await register();

    expect(await authorizeError(store, paramsOf(id), RESOURCE)).toBeNull();
  });

  it('refuses an unknown client without redirecting', async () => {
    expect(await authorizeError(store, paramsOf('nope'), RESOURCE)).toMatchObject({ redirect: false, error: 'invalid_client' });
  });

  it('refuses a callback that was not registered, without redirecting', async () => {
    const id = await register();

    expect(await authorizeError(store, paramsOf(id, { redirectUri: 'https://evil.example/cb' }), RESOURCE)).toMatchObject({ redirect: false, error: 'invalid_request' });
  });

  it('refuses a request without PKCE S256, redirecting the error', async () => {
    const id = await register();

    expect(await authorizeError(store, paramsOf(id, { challengeMethod: 'plain' }), RESOURCE)).toMatchObject({ redirect: true, error: 'invalid_request' });
    expect(await authorizeError(store, paramsOf(id, { challenge: '' }), RESOURCE)).toMatchObject({ redirect: true, error: 'invalid_request' });
  });

  it('refuses a resource that is not this server', async () => {
    const id = await register();

    expect(await authorizeError(store, paramsOf(id, { resource: 'https://other.example/mcp' }), RESOURCE)).toMatchObject({ redirect: true, error: 'invalid_target' });
  });

  it('redirects with a one-time code and the client state', async () => {
    const id = await register();
    const redirect = new URL(await completeAuthorize(store, paramsOf(id), { userId: 'u1', now: NOW }));

    expect(`${redirect.origin}${redirect.pathname}`).toBe(CLAUDE_CALLBACK);
    expect(redirect.searchParams.get('state')).toBe('xyz');
    expect(redirect.searchParams.get('code')).toBeTruthy();
  });
});

describe('token endpoint', () => {
  it('trades the code and the PKCE verifier for access and refresh tokens', async () => {
    const result = await tokens(await register());

    expect(result).toMatchObject({ token_type: 'Bearer', expires_in: HOUR_S });
    expect(result.refresh_token).toBeTruthy();
  });

  it('stores only hashes of the tokens', async () => {
    const result = await tokens(await register());

    expect(JSON.stringify(store.grants)).not.toContain(result.access_token);
    expect(JSON.stringify(store.grants)).not.toContain(result.refresh_token);
  });

  it('refuses a wrong verifier', async () => {
    const id = await register();
    const code = await codeOf(id);

    expect(await exchange(store, ORIGIN, form({ grant_type: 'authorization_code', code, client_id: id, redirect_uri: CLAUDE_CALLBACK, code_verifier: 'w'.repeat(64) }), NOW)).toMatchObject({ error: 'invalid_grant' });
  });

  it('burns the code after one use', async () => {
    const id = await register();
    const code = await codeOf(id);
    const fields = { grant_type: 'authorization_code', code, client_id: id, redirect_uri: CLAUDE_CALLBACK, code_verifier: VERIFIER };

    expect(await exchange(store, ORIGIN, form(fields), NOW)).toHaveProperty('access_token');
    expect(await exchange(store, ORIGIN, form(fields), NOW)).toMatchObject({ error: 'invalid_grant' });
  });

  it('refuses an expired code', async () => {
    const id = await register();
    const code = await codeOf(id);

    expect(await exchange(store, ORIGIN, form({ grant_type: 'authorization_code', code, client_id: id, redirect_uri: CLAUDE_CALLBACK, code_verifier: VERIFIER }), NOW + CODE_TTL_S + 1)).toMatchObject({ error: 'invalid_grant' });
  });

  it('refuses a code presented by another client', async () => {
    const id = await register();
    const other = await register('https://claude.com/api/mcp/auth_callback');
    const code = await codeOf(id);

    expect(await exchange(store, ORIGIN, form({ grant_type: 'authorization_code', code, client_id: other, redirect_uri: CLAUDE_CALLBACK, code_verifier: VERIFIER }), NOW)).toMatchObject({ error: 'invalid_grant' });
  });

  it('refuses an unsupported grant type', async () => {
    expect(await exchange(store, ORIGIN, form({ grant_type: 'password' }), NOW)).toMatchObject({ error: 'unsupported_grant_type' });
  });

  it('refreshes by rotating: the old refresh token dies with its access token', async () => {
    const id = await register();
    const first = await tokens(id);
    const second = await exchange(store, ORIGIN, form({ grant_type: 'refresh_token', refresh_token: first.refresh_token, client_id: id }), NOW + 10);

    expect(second).toHaveProperty('access_token');
    expect(await exchange(store, ORIGIN, form({ grant_type: 'refresh_token', refresh_token: first.refresh_token, client_id: id }), NOW + 20)).toMatchObject({ error: 'invalid_grant' });
    expect(await verifyAccess(store, first.access_token, NOW + 20, RESOURCE)).toBeNull();
  });

  it('refuses a refresh token of another client', async () => {
    const id = await register();
    const other = await register('https://claude.com/api/mcp/auth_callback');
    const first = await tokens(id);

    expect(await exchange(store, ORIGIN, form({ grant_type: 'refresh_token', refresh_token: first.refresh_token, client_id: other }), NOW)).toMatchObject({ error: 'invalid_grant' });
  });
});

describe('access verification', () => {
  it('identifies the user behind a live access token', async () => {
    const result = await tokens(await register());

    expect(await verifyAccess(store, result.access_token, NOW + 5, RESOURCE)).toMatchObject({ userId: 'u1' });
  });

  it('rejects an expired access token', async () => {
    const result = await tokens(await register());

    expect(await verifyAccess(store, result.access_token, NOW + HOUR_S + 1, RESOURCE)).toBeNull();
  });

  it('rejects a token minted for another resource', async () => {
    const result = await tokens(await register());

    expect(await verifyAccess(store, result.access_token, NOW, 'https://other.example/mcp')).toBeNull();
  });

  it('rejects garbage', async () => {
    expect(await verifyAccess(store, 'nope', NOW, RESOURCE)).toBeNull();
  });

  it('revoking by the refresh token kills the access token too', async () => {
    const result = await tokens(await register());
    await revoke(store, result.refresh_token);

    expect(await verifyAccess(store, result.access_token, NOW, RESOURCE)).toBeNull();
  });
});
