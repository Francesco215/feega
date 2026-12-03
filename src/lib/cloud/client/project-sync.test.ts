import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CLOUD_PROJECT_API, cloudProjectSync } from './project-sync';

const MINUTE = 60_000;

type Call = { url: string; body: Record<string, unknown> };

function setup(over: { status?: (call: Call) => number; edits?: () => Promise<boolean> } = {}) {
  const calls: Call[] = [];
  const send = (async (url: string, init: RequestInit) => {
    const call = { url, body: JSON.parse(String(init.body)) };
    calls.push(call);
    const status = over.status?.(call) ?? 200;

    return new Response(JSON.stringify({ id: 'p1', ok: true }), { status });
  }) as unknown as typeof fetch;
  const sync = cloudProjectSync({ repo: 'acme/shop', ref: 'main', send, edits: over.edits ?? (async () => false) });

  return { sync, calls };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('cloudProjectSync', () => {
  it('reports the repo and branch, then beats on the cloud surface', async () => {
    const { sync, calls } = setup();

    sync.start();
    await vi.advanceTimersByTimeAsync(0);

    expect(calls).toEqual([
      { url: CLOUD_PROJECT_API.seen, body: { name: 'shop', framework: null, repo: 'acme/shop', branch: 'main' } },
      { url: '/api/cloud/projects/p1/presence', body: { surface: 'cloud', device: null, edited: false } }
    ]);
  });

  it('beats every minute until stopped', async () => {
    const { sync, calls } = setup();
    sync.start();
    await vi.advanceTimersByTimeAsync(0);

    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    sync.stop();
    await vi.advanceTimersByTimeAsync(5 * MINUTE);

    expect(calls.filter((call) => call.url.endsWith('/presence'))).toHaveLength(3);
  });

  it('flags a beat as edited when the editor changed source files since the last one', async () => {
    let changed = false;
    const { sync, calls } = setup({ edits: async () => changed });
    sync.start();
    await vi.advanceTimersByTimeAsync(0);

    changed = true;
    await vi.advanceTimersByTimeAsync(MINUTE);
    changed = false;
    await vi.advanceTimersByTimeAsync(MINUTE);

    expect(calls.filter((call) => call.url.endsWith('/presence')).map((call) => call.body.edited)).toEqual([false, true, false]);
  });

  it('swallows a failing server and keeps going', async () => {
    let down = true;
    const { sync, calls } = setup({ status: () => (down ? 500 : 200) });
    sync.start();
    await vi.advanceTimersByTimeAsync(0);

    down = false;
    await vi.advanceTimersByTimeAsync(MINUTE);

    expect(calls.map((call) => call.url)).toEqual([CLOUD_PROJECT_API.seen, CLOUD_PROJECT_API.seen, '/api/cloud/projects/p1/presence']);
  });

  it('reports the project again after a 404 on presence', async () => {
    let gone = true;
    const { sync, calls } = setup({
      status: (call) => {
        if (gone && call.url.endsWith('/presence')) {
          gone = false;
          return 404;
        }
        return 200;
      }
    });
    sync.start();
    await vi.advanceTimersByTimeAsync(0);

    await vi.advanceTimersByTimeAsync(MINUTE);

    expect(calls.filter((call) => call.url === CLOUD_PROJECT_API.seen)).toHaveLength(2);
  });

  it('does not throw when the network is down', async () => {
    const sync = cloudProjectSync({
      repo: 'acme/shop',
      ref: 'main',
      send: (async () => {
        throw new TypeError('offline');
      }) as unknown as typeof fetch,
      edits: async () => false
    });

    sync.start();

    await expect(vi.advanceTimersByTimeAsync(2 * MINUTE)).resolves.not.toThrow();
  });
});
