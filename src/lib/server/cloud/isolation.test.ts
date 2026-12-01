import { describe, expect, it } from 'vitest';
import { crossOriginIsolation } from './isolation';

const COOP = 'cross-origin-opener-policy';
const COEP = 'cross-origin-embedder-policy';

async function headersAt(pathname: string): Promise<Headers> {
  const event = { url: new URL(`https://oh.feega.app${pathname}`) };
  const response = await crossOriginIsolation({ event, resolve: async () => new Response('ok') } as any);
  return response.headers;
}

describe('cross-origin isolation', () => {
  it('isolates the cloud page', async () => {
    const headers = await headersAt('/app/cloud');

    expect(headers.get(COOP)).toBe('same-origin');
    expect(headers.get(COEP)).toBe('require-corp');
  });

  it('isolates the cloud page data request', async () => {
    const headers = await headersAt('/app/cloud/__data.json');

    expect(headers.get(COEP)).toBe('require-corp');
  });

  it('leaves the dashboard and look-alike paths alone', async () => {
    for (const path of ['/app', '/app/settings/profile', '/app/cloudy']) {
      const headers = await headersAt(path);

      expect(headers.get(COOP)).toBeNull();
      expect(headers.get(COEP)).toBeNull();
    }
  });
});
