import { DEPCACHE_DB } from './depcache';

export type WipeTarget = { name: string; wipe: () => Promise<void> };

export type StaleStorage = {
  readBuild: () => string | null;
  writeBuild: (id: string) => void;
  targets: WipeTarget[];
};

type Registration = { unregister: () => Promise<unknown> };
type WorkerContainer = { getRegistrations: () => Promise<readonly Registration[]> };
type CacheContainer = { keys: () => Promise<string[]>; delete: (key: string) => Promise<unknown> };

const BUILD_KEY = 'feega-cloud-build';
const OPFS_DIRS = ['vv-vfs', 'vv-depcache'];
const VIVARI_CACHE_PREFIX = 'vv-';

const deleteDatabase = (name: string) =>
  new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });

const deleteOpfsDir = async (name: string) => {
  const root = await navigator.storage.getDirectory();
  await root.removeEntry(name, { recursive: true }).catch((error: DOMException) => {
    if (error.name !== 'NotFoundError') {
      throw error;
    }
  });
};

export const serviceWorkersTarget = (container: WorkerContainer | undefined): WipeTarget => ({
  name: 'service workers',
  wipe: async () => {
    const registrations = (await container?.getRegistrations()) ?? [];
    await Promise.all(registrations.map((registration) => registration.unregister()));
  }
});

export const cachesTarget = (container: CacheContainer | undefined): WipeTarget => ({
  name: 'caches',
  wipe: async () => {
    const keys = (await container?.keys()) ?? [];
    await Promise.all(keys.filter((key) => key.startsWith(VIVARI_CACHE_PREFIX)).map((key) => container?.delete(key)));
  }
});

const browserTargets = (): WipeTarget[] => [
  { name: 'dependency cache', wipe: () => deleteDatabase(DEPCACHE_DB) },
  ...OPFS_DIRS.map((dir) => ({ name: dir, wipe: () => deleteOpfsDir(dir) })),
  serviceWorkersTarget(navigator.serviceWorker),
  cachesTarget(globalThis.caches)
];

export const browserStorage = (): StaleStorage => ({
  readBuild: () => {
    try {
      return localStorage.getItem(BUILD_KEY);
    } catch {
      return null;
    }
  },
  writeBuild: (id) => {
    try {
      localStorage.setItem(BUILD_KEY, id);
    } catch {
      return;
    }
  },
  targets: browserTargets()
});

export async function wipeStorage(storage: StaleStorage): Promise<void> {
  await Promise.all(storage.targets.map((target) => target.wipe().catch(() => undefined)));
}

export async function clearedForBuild(storage: StaleStorage, build: string): Promise<void> {
  if (storage.readBuild() === build) {
    return;
  }

  await wipeStorage(storage);
  storage.writeBuild(build);
}
