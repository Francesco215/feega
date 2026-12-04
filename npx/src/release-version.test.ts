import { describe, expect, it } from 'vitest';
import { releaseVersionOf } from '../release-version.mjs';

const answering = (body: unknown, ok = true) => async () => ({ ok, json: async () => body }) as Response;

describe('releaseVersionOf', () => {
  it('takes the version published on npm, not the one in the repo', async () => {
    expect(await releaseVersionOf({ fetch: answering({ version: '0.5.7' }), fallback: '0.3.0' })).toBe('0.5.7');
  });

  it('falls back to the repo version when npm is unreachable', async () => {
    const down = async () => Promise.reject(new Error('offline'));
    expect(await releaseVersionOf({ fetch: down, fallback: '0.3.0' })).toBe('0.3.0');
  });

  it('falls back when npm answers with something else', async () => {
    expect(await releaseVersionOf({ fetch: answering({}), fallback: '0.3.0' })).toBe('0.3.0');
    expect(await releaseVersionOf({ fetch: answering({ version: '0.5.7' }, false), fallback: '0.3.0' })).toBe('0.3.0');
  });
});
