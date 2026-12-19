// Web key-value store (PWA on iOS, Windows, Linux, desktop browsers).
// IndexedDB first: it holds far more than localStorage (plate photos are stored
// as data: URLs on web) and survives offline. Falls back to localStorage, then
// to memory (private-mode Safari), so a storage failure never blocks app boot.
export interface KV {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

const DB_NAME = "galley";
const STORE = "kv";

let dbPromise: Promise<IDBDatabase | null> | null = null;
function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  // Ask the browser not to evict Galley's data under storage pressure.
  try { void navigator.storage?.persist?.(); } catch { /* optional */ }
  return dbPromise;
}

function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then((db) => {
    if (!db) throw new Error("indexedDB unavailable");
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  });
}

const memory = new Map<string, string>();
function local(): Storage | null {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
}

// Normal writes go to IndexedDB only. A localStorage copy exists only when an
// IndexedDB write failed (quota, private mode), so it is newer than whatever
// IndexedDB still holds and must win on read; a later successful IndexedDB
// write removes it. Within a session the in-memory copy is always the latest.
export const kv: KV = {
  async getItem(key) {
    if (memory.has(key)) return memory.get(key)!;
    const ls = local();
    try { const v = ls?.getItem(key); if (v != null) return v; } catch { /* fall through */ }
    try {
      const v = await idb<unknown>("readonly", (s) => s.get(key));
      if (typeof v === "string") return v;
    } catch { /* fall through */ }
    return null;
  },
  async setItem(key, value) {
    memory.set(key, value);
    try {
      await idb("readwrite", (s) => s.put(value, key));
      try { local()?.removeItem(key); } catch { /* nothing stale to clear */ }
      return;
    } catch { /* fall through */ }
    try { local()?.setItem(key, value); } catch { /* quota or private mode: memory only */ }
  },
};
