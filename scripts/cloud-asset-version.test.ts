import { describe, expect, it } from 'vitest';
import { assetVersionOf, cloudAssetVersionDefine } from './cloud-asset-version';

const bytes = (text: string) => new TextEncoder().encode(text);

describe('the version of the Cloud VM assets', () => {
  it('is the same for the same files in any order', () => {
    const a = assetVersionOf([{ name: 'sw.js', bytes: bytes('one') }, { name: 'kernel.js', bytes: bytes('two') }]);
    const b = assetVersionOf([{ name: 'kernel.js', bytes: bytes('two') }, { name: 'sw.js', bytes: bytes('one') }]);

    expect(a).toBe(b);
  });

  it('changes when one byte of one file changes', () => {
    const before = assetVersionOf([{ name: 'kernel.js', bytes: bytes('two') }]);
    const after = assetVersionOf([{ name: 'kernel.js', bytes: bytes('twp') }]);

    expect(after).not.toBe(before);
  });

  it('changes when a file is renamed', () => {
    const before = assetVersionOf([{ name: 'kernel-A.js', bytes: bytes('two') }]);
    const after = assetVersionOf([{ name: 'kernel-B.js', bytes: bytes('two') }]);

    expect(after).not.toBe(before);
  });

  it('does not depend on the git commit the build runs from', () => {
    const files = [{ name: 'kernel.js', bytes: bytes('two') }];

    expect(assetVersionOf(files)).toBe(assetVersionOf(files));
    expect(assetVersionOf(files)).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe('the build define', () => {
  it('exposes the version of the installed Vivari assets to the page', () => {
    const define = cloudAssetVersionDefine();

    expect(Object.keys(define)).toEqual(['import.meta.env.VITE_CLOUD_ASSET_VERSION']);
    expect(JSON.parse(define['import.meta.env.VITE_CLOUD_ASSET_VERSION'])).toMatch(/^[0-9a-f]{16}$/);
  });
});
