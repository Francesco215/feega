import { describe, expect, it } from 'vitest';
import { cachesTarget, clearedForBuild, serviceWorkersTarget, wipeStorage, type StaleStorage } from './stale-storage';

function fake(stored: string | null) {
  const wiped: string[] = [];
  const state = { stored };
  const storage: StaleStorage = {
    readBuild: () => state.stored,
    writeBuild: (id) => void (state.stored = id),
    targets: [
      { name: 'dependency cache', wipe: async () => void wiped.push('deps') },
      { name: 'vm files', wipe: async () => void wiped.push('vfs') }
    ]
  };
  return { storage, wiped, state };
}

describe('browser data from an older build', () => {
  it('is wiped before the VM boots when the build id differs', async () => {
    const { storage, wiped, state } = fake('old');
    await clearedForBuild(storage, 'new');
    expect(wiped).toEqual(['deps', 'vfs']);
    expect(state.stored).toBe('new');
  });

  it('is wiped when no build id was ever stored', async () => {
    const { storage, wiped } = fake(null);
    await clearedForBuild(storage, 'new');
    expect(wiped).toEqual(['deps', 'vfs']);
  });

  it('is kept when the build id matches', async () => {
    const { storage, wiped } = fake('same');
    await clearedForBuild(storage, 'same');
    expect(wiped).toEqual([]);
  });

  it('still stores the new id when one target fails to wipe', async () => {
    const { storage, wiped, state } = fake('old');
    storage.targets[0].wipe = async () => {
      throw new Error('blocked');
    };
    await clearedForBuild(storage, 'new');
    expect(wiped).toEqual(['vfs']);
    expect(state.stored).toBe('new');
  });
});

describe('wiping the Cloud data of this browser', () => {
  it('wipes every target and leaves the stored build id alone', async () => {
    const { storage, wiped, state } = fake('same');

    await wipeStorage(storage);

    expect(wiped).toEqual(['deps', 'vfs']);
    expect(state.stored).toBe('same');
  });

  it('wipes the other targets when one throws', async () => {
    const { storage, wiped } = fake('same');
    storage.targets[0].wipe = async () => {
      throw new Error('blocked');
    };

    await wipeStorage(storage);

    expect(wiped).toEqual(['vfs']);
  });
});

describe('the service worker of an older build', () => {
  it('is unregistered with every registration of the origin', async () => {
    const unregistered: string[] = [];
    const registration = (scope: string) => ({ scope, unregister: async () => void unregistered.push(scope) });
    const container = { getRegistrations: async () => [registration('/'), registration('/app/')] };

    await serviceWorkersTarget(container).wipe();

    expect(unregistered).toEqual(['/', '/app/']);
  });

  it('is skipped without a service worker container', async () => {
    await expect(serviceWorkersTarget(undefined).wipe()).resolves.toBeUndefined();
  });
});

describe('the caches of an older build', () => {
  it('drops the Vivari caches and keeps the others', async () => {
    const dropped: string[] = [];
    const caches = { keys: async () => ['vv-precache-a', 'other', 'vv-precache-b'], delete: async (key: string) => void dropped.push(key) };

    await cachesTarget(caches).wipe();

    expect(dropped).toEqual(['vv-precache-a', 'vv-precache-b']);
  });

  it('is skipped without CacheStorage', async () => {
    await expect(cachesTarget(undefined).wipe()).resolves.toBeUndefined();
  });
});
