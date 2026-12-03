import { describe, expect, it } from 'vitest';
import { httpAccountProjects } from './account-projects';

const body = { projects: [{ id: 'p1', name: 'shop', framework: 'next', repo: 'acme/shop', branch: 'main', lastOpenedAt: '2026-12-03T10:00:00Z', presence: [], links: { live: 0, viewers: 0 }, lastEditedBy: null, lastEditedAt: null }] };

describe('httpAccountProjects', () => {
  it('asks GET /api/v1/projects with the bearer token', async () => {
    const calls: { url: string; auth: string }[] = [];
    const fetch = (async (url: string, init: { headers: Record<string, string> }) => (calls.push({ url, auth: init.headers.authorization }), { ok: true, json: async () => body })) as unknown as typeof globalThis.fetch;

    const projects = await httpAccountProjects({ base: 'https://oh.test', token: async () => 'jwt', fetch })();

    expect(calls).toEqual([{ url: 'https://oh.test/api/v1/projects', auth: 'Bearer jwt' }]);
    expect(projects?.[0].name).toBe('shop');
  });

  it('is null when signed out, without calling the network', async () => {
    const fetch = (async () => {
      throw new Error('called');
    }) as unknown as typeof globalThis.fetch;

    expect(await httpAccountProjects({ base: 'https://oh.test', token: async () => null, fetch })()).toBeNull();
  });

  it('is null when the request fails', async () => {
    const fetch = (async () => ({ ok: false, json: async () => ({}) })) as unknown as typeof globalThis.fetch;

    expect(await httpAccountProjects({ base: 'https://oh.test', token: async () => 'jwt', fetch })()).toBeNull();
  });
});
