export type DepStore = { get: (key: string) => Promise<Uint8Array | null>; put: (key: string, bytes: Uint8Array) => Promise<void> };

type Entry = { key: string; size: number; usedAt: number };
type Row = Entry & { bytes: Uint8Array };
type LockEntry = { link?: boolean; resolved?: string };

const DB_NAME = 'feega-depcache';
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

  const save = (key: string, bytes: Uint8Array) => store.put(key, bytes.slice()).catch(() => undefined);

  return { lookup, save };
}

const requested = <T>(request: IDBRequest<T>) => new Promise<T>((resolve, reject) => Object.assign(request, { onsuccess: () => resolve(request.result), onerror: () => reject(request.error) }));

function opened(): Promise<IDBDatabase> {
  const request = indexedDB.open(DB_NAME, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(SNAPSHOTS, { keyPath: 'key' });
  return requested(request);
}

async function capBytes(): Promise<number> {
  const { quota = BROWSER_CAP_BYTES } = (await navigator.storage?.estimate?.()) ?? {};
  return Math.min(BROWSER_CAP_BYTES, quota * QUOTA_SHARE);
}

export function browserStore(): DepStore {
  const db = opened();
  const store = async (mode: IDBTransactionMode) => (await db).transaction(SNAPSHOTS, mode).objectStore(SNAPSHOTS);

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

  return { get, put };
}
