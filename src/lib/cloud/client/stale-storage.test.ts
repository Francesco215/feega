import { describe, expect, it } from 'vitest';
import { clearedForBuild, type StaleStorage } from './stale-storage';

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
