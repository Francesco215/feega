import { DEPCACHE_DB } from './depcache';

export type WipeTarget = { name: string; wipe: () => Promise<void> };

export type StaleStorage = {
  readBuild: () => string | null;
  writeBuild: (id: string) => void;
  targets: WipeTarget[];
};

const BUILD_KEY = 'feega-cloud-build';
const OPFS_DIRS = ['vv-vfs', 'vv-depcache'];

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

const TARGETS: WipeTarget[] = [
  { name: 'dependency cache', wipe: () => deleteDatabase(DEPCACHE_DB) },
  ...OPFS_DIRS.map((dir) => ({ name: dir, wipe: () => deleteOpfsDir(dir) }))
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
  targets: TARGETS
});

export async function clearedForBuild(storage: StaleStorage, build: string): Promise<void> {
  if (storage.readBuild() === build) {
    return;
  }

  await Promise.all(storage.targets.map((target) => target.wipe().catch(() => undefined)));
  storage.writeBuild(build);
}
