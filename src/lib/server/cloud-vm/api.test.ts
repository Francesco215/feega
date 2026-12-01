import { describe, expect, it } from 'vitest';
import { cloudApi, SignIn, type CloudCall, type Hub } from './api';
import { previewStoreOf } from './previews';
import { memoryBucket } from './memory-bucket';
import { roomOfCode, tokenExpiry } from './signed';

const SECRET = 's';
const HTTP_OK = 200;
const APP = { clientId: 'id', secret: 'shh', slug: 'feega' };
const REALTIME = { url: 'https://db.example', key: 'anon' };

function hubReading(readable: string[]): Hub {
  return {
    canRead: async (repo: string) => readable.includes(repo),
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
    store: previewStoreOf(memoryBucket().bucket),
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
  it('hands out direct uploads, then publishes a signed link once they landed, and only its owner revokes it', async () => {
    const { bucket, upload } = memoryBucket();
    const call = callOf({ store: previewStoreOf(bucket) });
    const html = new TextEncoder().encode('<p>hi</p>');
    const begun = await (await cloudApi.publishPreview(call, at('/api/cloud/previews'), { repo: 'ada/site', days: 7, sizes: { 'index.html': html.byteLength } })).json();
    begun.uploads.forEach(({ url }: { url: string }) => upload(url, html));

    expect((await cloudApi.finishPreview(callOf({ userId: 'u2', store: call.store }), at('/api/cloud/previews/finish'), { id: begun.id })).status).toBe(400);
    const { id, url } = await (await cloudApi.finishPreview(call, at('/api/cloud/previews/finish'), { id: begun.id })).json();
    const link = new URL(url);

    expect(link.pathname).toBe(`/p/${id}`);
    expect(tokenExpiry(id, link.searchParams.get('t'), SECRET)).not.toBeNull();
    expect((await cloudApi.revokePreview(callOf({ userId: 'u2', store: call.store }), at(`/api/cloud/previews?id=${id}`))).status).toBe(404);
    expect((await cloudApi.revokePreview(call, at(`/api/cloud/previews?id=${id}`))).status).toBe(HTTP_OK);
  });

  it('refuses a build of a repo the caller cannot read', async () => {
    const sizes = { 'index.html': 1 };

    expect((await cloudApi.publishPreview(callOf(), at('/api/cloud/previews'), { repo: 'eve/secret', days: 7, sizes })).status).toBe(403);
  });

  it('refuses a build over the size cap', async () => {
    const sizes = { 'index.html': 51 * 1024 * 1024 };

    expect((await cloudApi.publishPreview(callOf(), at('/api/cloud/previews'), { repo: 'ada/site', days: 7, sizes })).status).toBe(400);
  });
});
