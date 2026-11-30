import { describe, expect, it } from 'vitest';
import { inPreview } from './preview-headers';

const origins = { app: new URL('http://localhost:3000'), preview: 'http://127.0.0.1:4100' };

describe('inPreview', () => {
  it('a provider callback to the app lands in the preview', () => {
    expect(inPreview('http://localhost:3000/callback?code=granted', origins)).toBe('http://127.0.0.1:4100/callback?code=granted');
  });

  it('every loopback name of the app port counts as the app', () => {
    expect(inPreview('http://127.0.0.1:3000/', origins)).toBe('http://127.0.0.1:4100/');
  });

  it('another port or host is not the app', () => {
    expect([inPreview('http://localhost:3001/', origins), inPreview('https://provider.dev/authorize', origins)]).toEqual([null, null]);
  });

  it('an app served without the proxy is left alone', () => {
    expect(inPreview('http://localhost:3000/', { app: new URL('http://localhost:3000'), preview: 'http://localhost:3000' })).toBeNull();
  });
});
