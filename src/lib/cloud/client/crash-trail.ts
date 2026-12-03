export type Trail = { stage: string; repo: string; at: number; assetVersion: string; attempt: number };

export type TrailMemory = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export enum Entry {
  Boot = 'boot',
  Explain = 'explain',
  ExplainFinal = 'explain-final'
}

const TRAIL_KEY = 'feega-cloud-trail';
const CRASHES_KEY = 'feega-cloud-crashes';
const RETRY_KEY = 'feega-cloud-retry';
const NO_CRASH = 0;
const ONE_CRASH = 1;

export const browserTrailMemory = (): TrailMemory => ({
  getItem: (key) => sessionStorage.getItem(key),
  setItem: (key, value) => sessionStorage.setItem(key, value),
  removeItem: (key) => sessionStorage.removeItem(key)
});

const quietly = <T>(step: () => T, otherwise: T): T => {
  try {
    return step();
  } catch {
    return otherwise;
  }
};

const isTrail = (value: unknown): value is Trail => {
  const trail = value as Trail | null;

  return typeof trail?.stage === 'string' && typeof trail.repo === 'string' && typeof trail.at === 'number' && typeof trail.assetVersion === 'string' && typeof trail.attempt === 'number';
};

const crashesOf = (memory: TrailMemory): Record<string, number> => quietly(() => JSON.parse(memory.getItem(CRASHES_KEY) ?? '{}') as Record<string, number>, {});

const writeCrashes = (memory: TrailMemory, crashes: Record<string, number>) => quietly(() => memory.setItem(CRASHES_KEY, JSON.stringify(crashes)), undefined);

export const leaveTrail = (memory: TrailMemory, trail: Trail) => quietly(() => memory.setItem(TRAIL_KEY, JSON.stringify(trail)), undefined);

export const clearTrail = (memory: TrailMemory) => quietly(() => memory.removeItem(TRAIL_KEY), undefined);

export function takeStaleTrail(memory: TrailMemory): Trail | null {
  const found = quietly(() => JSON.parse(memory.getItem(TRAIL_KEY) ?? 'null'), null);
  if (!isTrail(found)) {
    clearTrail(memory);
    return null;
  }

  clearTrail(memory);
  writeCrashes(memory, { ...crashesOf(memory), [found.repo]: (crashesOf(memory)[found.repo] ?? NO_CRASH) + ONE_CRASH });

  return found;
}

export const grantRetry = (memory: TrailMemory, repo: string) => quietly(() => memory.setItem(RETRY_KEY, repo), undefined);

export function entryFor(memory: TrailMemory, repo: string): Entry {
  const crashes = crashesOf(memory)[repo] ?? NO_CRASH;
  if (crashes === NO_CRASH) {
    return Entry.Boot;
  }
  if (quietly(() => memory.getItem(RETRY_KEY), null) === repo) {
    quietly(() => memory.removeItem(RETRY_KEY), undefined);
    return Entry.Boot;
  }

  return crashes === ONE_CRASH ? Entry.Explain : Entry.ExplainFinal;
}

export function settled(memory: TrailMemory, repo: string) {
  clearTrail(memory);
  const { [repo]: _, ...rest } = crashesOf(memory);
  writeCrashes(memory, rest);
}
