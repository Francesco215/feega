import { beforeEach, describe, expect, it, vi } from 'vitest';

const stored = vi.hoisted(() => ({ emails: [] as string[] }));

vi.mock('$lib/server/updates/subscribers-db', () => ({
  dbSubscribe: async (email: string) => void stored.emails.push(email)
}));

import { POST } from './+server';

const post = (body: unknown) => POST({ request: new Request('https://oh.feega.app/api/v1/updates/subscribe', { method: 'POST', body: JSON.stringify(body) }) } as Parameters<typeof POST>[0]);

describe('POST /api/v1/updates/subscribe', () => {
  beforeEach(() => {
    stored.emails = [];
  });

  it('saves a lowercased email without any session', async () => {
    const res = await post({ email: ' Dev@Example.com ' });

    expect(res.status).toBe(204);
    expect(stored.emails).toEqual(['dev@example.com']);
  });

  it('refuses something that is not an email', async () => {
    const res = await post({ email: 'nope' });

    expect(res.status).toBe(400);
    expect(stored.emails).toEqual([]);
  });
});
