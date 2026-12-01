export const CacheSource = { Browser: 'browser', Server: 'server' };

const FROM_REPO = (entry) => entry.link === true || String(entry.resolved ?? '').startsWith('file:');
const DB_NAME = 'feega-depcache';
const SNAPSHOTS = 'snapshots';
const BROWSER_CAP_BYTES = 300 * 1024 * 1024;
const QUOTA_SHARE = 0.5;
const ENDPOINT = '/api/depcache/';

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

function onlyThirdParty(lockText) {
  try {
    return !Object.values(JSON.parse(lockText).packages ?? {}).some(FROM_REPO);
  } catch {
    return false;
  }
}

export async function depKeyOf(lockText, patchesVersion) {
  if (!lockText || !onlyThirdParty(lockText)) {
    return null;
  }

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${patchesVersion}\n${lockText}`));
  return hex(digest);
}

export function evictionsOf(entries, incoming, cap) {
  let used = entries.reduce((sum, e) => sum + e.size, 0) + incoming;
  const evicted = [];
  for (const entry of [...entries].sort((a, b) => a.usedAt - b.usedAt)) {
    if (used <= cap) {
      break;
    }
    evicted.push(entry.key);
    used -= entry.size;
  }

  return evicted;
}

const quietly = (promise) => promise.catch(() => null);

export function depCache({ local, remote }) {
  async function lookup(key) {
    const kept = await quietly(local.get(key));
    if (kept) {
      return { bytes: kept, source: CacheSource.Browser };
    }

    const fetched = await quietly(remote.get(key));
    if (!fetched) {
      return null;
    }

    await quietly(local.put(key, fetched.slice()));
    return { bytes: fetched, source: CacheSource.Server };
  }

  const save = (key, bytes) => Promise.all([quietly(local.put(key, bytes.slice())), quietly(remote.put(key, bytes))]);

  return { lookup, save };
}

const requested = (request) => new Promise((resolve, reject) => Object.assign(request, { onsuccess: () => resolve(request.result), onerror: () => reject(request.error) }));

function opened() {
  const request = indexedDB.open(DB_NAME, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(SNAPSHOTS, { keyPath: 'key' });
  return requested(request);
}

async function capBytes() {
  const { quota = BROWSER_CAP_BYTES } = (await navigator.storage?.estimate?.()) ?? {};
  return Math.min(BROWSER_CAP_BYTES, quota * QUOTA_SHARE);
}

export function browserStore() {
  const db = opened();
  const store = async (mode) => (await db).transaction(SNAPSHOTS, mode).objectStore(SNAPSHOTS);

  async function get(key) {
    const row = await requested((await store('readonly')).get(key));
    if (!row) {
      return null;
    }
    (await store('readwrite')).put({ ...row, usedAt: Date.now() });
    return row.bytes;
  }

  async function put(key, bytes) {
    const rows = await requested((await store('readonly')).getAll());
    const cap = await capBytes();
    if (bytes.byteLength > cap) {
      return;
    }
    const entries = rows.filter((row) => row.key !== key).map(({ key, size, usedAt }) => ({ key, size, usedAt }));
    const writable = await store('readwrite');
    evictionsOf(entries, bytes.byteLength, cap).forEach((evicted) => writable.delete(evicted));
    await requested(writable.put({ key, bytes, size: bytes.byteLength, usedAt: Date.now() }));
  }

  return { get, put };
}

export function serverStore({ canStore }) {
  async function get(key) {
    const response = await fetch(ENDPOINT + key);
    return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
  }

  async function put(key, bytes) {
    if (canStore()) {
      await fetch(ENDPOINT + key, { method: 'PUT', body: bytes });
    }
  }

  return { get, put };
}
