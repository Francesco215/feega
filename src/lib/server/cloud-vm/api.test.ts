import { describe, expect, it } from 'vitest';
import { cloudApi, SignIn, type CloudCall, type Hub } from './api';
import { previewStoreOf, type Bucket } from './previews';
import { roomOfCode, tokenExpiry } from './signed';
import { Readability } from './github';

const SECRET = 's';
const HTTP_OK = 200;
const APP = { clientId: 'id', secret: 'shh', slug: 'feega' };
const REALTIME = { url: 'https://db.example', key: 'anon' };

function memoryBucket(): Bucket {
  const objects = new Map<string, Uint8Array>();
  return { put: async (p, b) => void objects.set(p, b), get: async (p) => objects.get(p) ?? null, remove: async (ps) => ps.forEach((p) => objects.delete(p)) };
}

function hubReading(readable: string[], otherwise = Readability.Unreadable): Hub {
  return {
    canRead: async (repo: string) => (readable.includes(repo) ? Readability.Readable : otherwise),
    repos: async () => [],
    branches: async () => ['main', 'dev'],
    tarball: async () => new Response('tar').body,
    headOf: async () => 'abc123',
    pullRequest: async () => 'https://github.com/ada/site/pull/1'
  } as unknown as Hub;
}

function callOf(overrides: Partial<CloudCall> = {}): CloudCall {
  return {
    userId: 'u1',
    secret: SECRET,
    app: APP,
    login: 'ada',
    avatar: '',
    hub: hubReading(['ada/site']),
    realtime: REALTIME,
    store: previewStoreOf(memoryBucket()),
    send: async () => new Response('public tar'),
    ...overrides
  };
}

const at = (path: string) => new URL(`https://oh.feega.app${path}`);

describe('me', () => {
  it('says signed in with the GitHub login and the install link', async () => {
    expect(await cloudApi.me(callOf()).json()).toEqual({ signIn: SignIn.SignedIn, login: 'ada', avatar: '', installUrl: 'https://github.com/apps/feega/installations/new' });
  });

  it('says signed out without a grant, and unavailable without a GitHub App', async () => {
    expect(await cloudApi.me(callOf({ hub: null })).json()).toEqual({ signIn: SignIn.SignedOut });
    expect(await cloudApi.me(callOf({ hub: null, app: null })).json()).toEqual({ signIn: SignIn.Unavailable });
  });
});

describe('room', () => {
  it('gives a reader the channel of the repo and ref, with their login', async () => {
    const answer = await (await cloudApi.room(callOf(), at('/api/cloud/room?repo=ada/site&ref=main'))).json();

    expect(answer).toMatchObject({ name: 'ada', role: 'editor', realtime: REALTIME });
    expect(answer.channel).toMatch(/^cloud-room:/);
    expect(answer.id).toHaveLength(12);
  });

  it('refuses a caller without a GitHub grant, and one who cannot read the repo', async () => {
    expect((await cloudApi.room(callOf({ hub: null }), at('/api/cloud/room?repo=ada/site'))).status).toBe(401);
    expect((await cloudApi.room(callOf(), at('/api/cloud/room?repo=eve/secret'))).status).toBe(403);
  });

  it('answers 503 while GitHub is down, and asks again on the retry', async () => {
    const down = callOf({ userId: 'u-down', hub: hubReading([], Readability.Unavailable) });
    const refused = await cloudApi.room(down, at('/api/cloud/room?repo=ada/site'));

    expect(refused.status).toBe(503);
    expect(await refused.text()).toBe('GitHub is not responding, retry');
    expect((await cloudApi.room({ ...down, hub: hubReading(['ada/site']) }, at('/api/cloud/room?repo=ada/site'))).status).toBe(200);
  });

  it('gives the computer of a connect code the same channel as the editors', async () => {
    const code = await (await cloudApi.connect(callOf(), at('/api/cloud/connect?repo=ada/site&ref=main'))).json();
    const editor = await (await cloudApi.room(callOf(), at('/api/cloud/room?repo=ada/site&ref=main'))).json();
    const computer = await (await cloudApi.computerRoom(SECRET, REALTIME, at(`/api/cloud/room?code=${code.code}&name=ada's mac`))).json();

    expect(roomOfCode(code.code, SECRET)).toEqual({ repo: 'ada/site', ref: 'main' });
    expect(computer).toMatchObject({ channel: editor.channel, id: editor.id, name: "ada's mac", role: 'computer', repo: 'ada/site', ref: 'main' });
  });

  it('refuses a forged connect code', async () => {
    expect((await cloudApi.computerRoom(SECRET, REALTIME, at('/api/cloud/room?code=junk'))).status).toBe(403);
  });
});

describe('repo', () => {
  it('streams a public tarball when there is no grant, with no base commit', async () => {
    const response = await cloudApi.repo(callOf({ hub: null }), at('/api/cloud/repo?repo=ada/site'));

    expect(response.status).toBe(HTTP_OK);
    expect(response.headers.get('x-feega-commit')).toBe('');
    expect(await response.text()).toBe('public tar');
  });

  it('streams through the grant with the base commit', async () => {
    const response = await cloudApi.repo(callOf(), at('/api/cloud/repo?repo=ada/site&ref=main'));

    expect(response.headers.get('x-feega-commit')).toBe('abc123');
    expect(await response.text()).toBe('tar');
  });

  it('refuses a name that is not owner/name', async () => {
    expect((await cloudApi.repo(callOf(), at('/api/cloud/repo?repo=../x'))).status).toBe(400);
  });
});

describe('previews', () => {
  it('publishes a signed link to a readable repo build, and only its owner revokes it', async () => {
    const call = callOf();
    const files = { 'index.html': Buffer.from('<p>hi</p>').toString('base64') };
    const { id, url } = await (await cloudApi.publishPreview(call, at('/api/cloud/previews'), { repo: 'ada/site', days: 7, files })).json();
    const link = new URL(url);

    expect(link.pathname).toBe(`/p/${id}`);
    expect(tokenExpiry(id, link.searchParams.get('t'), SECRET)).not.toBeNull();
    expect((await cloudApi.revokePreview(callOf({ userId: 'u2', store: call.store }), at(`/api/cloud/previews?id=${id}`))).status).toBe(404);
    expect((await cloudApi.revokePreview(call, at(`/api/cloud/previews?id=${id}`))).status).toBe(HTTP_OK);
  });

  it('refuses a build of a repo the caller cannot read', async () => {
    const files = { 'index.html': 'eA==' };

    expect((await cloudApi.publishPreview(callOf(), at('/api/cloud/previews'), { repo: 'eve/secret', days: 7, files })).status).toBe(403);
  });
});
