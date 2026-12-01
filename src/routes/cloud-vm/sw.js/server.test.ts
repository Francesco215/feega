import { describe, expect, it } from 'vitest';
import { GET } from './+server';

describe('cloud VM service worker', () => {
  it('serves the Vivari worker allowed to control the whole origin', async () => {
    const response = await (GET as any)({});

    expect(response.headers.get('content-type')).toBe('text/javascript');
    expect(response.headers.get('service-worker-allowed')).toBe('/');
    expect(await response.text()).toContain('/preview/');
  });
});
