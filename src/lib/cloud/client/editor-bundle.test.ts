import { describe, expect, it } from 'vitest';
import { buildOf, hashOf } from './editor-bundle';
import { clearedForBuild, type StaleStorage } from './stale-storage';

function browser(stored: string | null) {
  const wiped: string[] = [];
  const state = { stored };
  const storage: StaleStorage = {
    readBuild: () => state.stored,
    writeBuild: (id) => void (state.stored = id),
    targets: [{ name: 'dependency cache', wipe: async () => void wiped.push('deps') }]
  };

  return { storage, wiped };
}

describe('the editor bundle hash', () => {
  it('differs when the bundle content differs', async () => {
    expect(await hashOf('{"cli.cjs":"old"}')).not.toBe(await hashOf('{"cli.cjs":"new"}'));
  });

  it('is the same for the same content', async () => {
    expect(await hashOf('same')).toBe(await hashOf('same'));
  });
});

describe('a browser holding an older editor bundle', () => {
  it('is wiped even when the VM assets did not change', async () => {
    const { storage, wiped } = browser(buildOf('assets-1', await hashOf('old bundle')));
    await clearedForBuild(storage, buildOf('assets-1', await hashOf('new bundle')));
    expect(wiped).toEqual(['deps']);
  });

  it('is kept when bundle and assets are both unchanged', async () => {
    const { storage, wiped } = browser(buildOf('assets-1', await hashOf('bundle')));
    await clearedForBuild(storage, buildOf('assets-1', await hashOf('bundle')));
    expect(wiped).toEqual([]);
  });
});
