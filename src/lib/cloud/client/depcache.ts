export type DepStore = { get: (key: string) => Promise<Uint8Array | null>; put: (key: string, bytes: Uint8Array) => Promise<void>; drop: (key: string) => Promise<void> };

type Entry = { key: string; size: number; usedAt: number };
type Row = Entry & { bytes: Uint8Array };
type LockEntry = { link?: boolean; resolved?: string };

export const DEPCACHE_DB = 'feega-depcache';
const SNAPSHOTS = 'snapshots';
const BROWSER_CAP_BYTES = 300 * 1024 * 1024;
const QUOTA_SHARE = 0.5;

const fromRepo = (entry: LockEntry) => entry.link === true || String(entry.resolved ?? '').startsWith('file:');

const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

function onlyThirdParty(lockText: string): boolean {
  try {
    return !Object.values<LockEntry>(JSON.parse(lockText).packages ?? {}).some(fromRepo);
  } catch {
    return false;
  }
}

export async function depKeyOf(lockText: string | undefined, patchesVersion: number): Promise<string | null> {
  if (!lockText || !onlyThirdParty(lockText)) {
    return null;
  }

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${patchesVersion}\n${lockText}`));
  return hex(digest);
}

export function evictionsOf(entries: Entry[], incoming: number, cap: number): string[] {
  let used = entries.reduce((sum, e) => sum + e.size, 0) + incoming;
  const evicted: string[] = [];
  for (const entry of [...entries].sort((a, b) => a.usedAt - b.usedAt)) {
    if (used <= cap) {
      break;
    }
    evicted.push(entry.key);
    used -= entry.size;
  }

  return evicted;
}

export function depCache(store: DepStore) {
  const lookup = (key: string) => store.get(key).catch(() => null);

  const save = (key: string, bytes: Uint8Array) => store.put(key, bytes).catch(() => undefined);

  const forget = (key: string) => store.drop(key).catch(() => undefined);

  return { lookup, save, forget };
}

const requested = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => Object.assign(request, { onsuccess: () => resolve(request.result), onerror: () => reject(request.error) }));

type Releasable = { close: () => void; onversionchange: ((...args: never[]) => unknown) | null };

export function releasedOnDelete(db: Releasable, onClosed: () => void = () => undefined) {
  db.onversionchange = () => {
    db.close();
    onClosed();
  };
}

async function opened(onClosed: () => void): Promise<IDBDatabase> {
  const request = indexedDB.open(DEPCACHE_DB, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(SNAPSHOTS, { keyPath: 'key' });
  const db = await requested(request);
  releasedOnDelete(db, onClosed);

  return db;
}

async function capBytes(): Promise<number> {
  const { quota = BROWSER_CAP_BYTES } = (await navigator.storage?.estimate?.()) ?? {};
  return Math.min(BROWSER_CAP_BYTES, quota * QUOTA_SHARE);
}

export function browserStore(): DepStore {
  let db: Promise<IDBDatabase> | null = null;
  const connection = () => (db ??= opened(() => (db = null)));
  const store = async (mode: IDBTransactionMode) => (await connection()).transaction(SNAPSHOTS, mode).objectStore(SNAPSHOTS);

  async function get(key: string) {
    const row: Row | undefined = await requested((await store('readonly')).get(key));
    if (!row) {
      return null;
    }

    (await store('readwrite')).put({ ...row, usedAt: Date.now() });
    return row.bytes;
  }

  async function put(key: string, bytes: Uint8Array) {
    const cap = await capBytes();
    if (bytes.byteLength > cap) {
      return;
    }

    const rows: Row[] = await requested((await store('readonly')).getAll());
    const entries = rows.filter((row) => row.key !== key).map(({ key, size, usedAt }) => ({ key, size, usedAt }));
    const writable = await store('readwrite');
    evictionsOf(entries, bytes.byteLength, cap).forEach((evicted) => writable.delete(evicted));
    await requested(writable.put({ key, bytes, size: bytes.byteLength, usedAt: Date.now() }));
  }

  async function drop(key: string) {
    await requested((await store('readwrite')).delete(key));
  }

  return { get, put, drop };
}

export type RestoreSteps = {
  restore: () => Promise<void>;
  forget: () => Promise<void>;
  install: () => Promise<void>;
  log: (line: string) => void;
};

export async function restoredOrFresh({ restore, forget, install, log }: RestoreSteps): Promise<void> {
  try {
    await restore();
  } catch {
    await forget();
    log('cached dependencies were stale, installing fresh');
    await install();
  }
}
