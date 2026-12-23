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

// Set once this browser has opened the database. From then on a failed open is an
// error, not "nothing saved yet": treating it as empty would let the app save an
// empty pantry over the real one.
const USED_FLAG = "galley:idb-used";

let dbPromise: Promise<IDBDatabase | null> | null = null;
/** Resolves null when this browser has no usable IndexedDB; failures aren't cached. */
function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise;
  const opening = new Promise<IDBDatabase | null>((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => {
        // iOS closes connections of backgrounded apps; reopen on next use.
        req.result.onclose = () => { dbPromise = null; };
        try { local()?.setItem(USED_FLAG, "1"); } catch { /* flag is best effort */ }
        resolve(req.result);
      };
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
  dbPromise = opening;
  void opening.then((db) => { if (!db && dbPromise === opening) dbPromise = null; });
  // Ask the browser not to evict Galley's data under storage pressure.
  try { void navigator.storage?.persist?.()?.catch?.(() => {}); } catch { /* optional */ }
  return opening;
}

async function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>, retry = true): Promise<T> {
  const db = await openDb();
  if (!db) throw new Error("indexedDB unavailable");
  let tx: IDBTransaction;
  try {
    tx = db.transaction(STORE, mode);
  } catch (e) {
    // The connection was dropped without an onclose event.
    dbPromise = null;
    if (retry) return idb(mode, run, false);
    throw e;
  }
  return new Promise<T>((resolve, reject) => {
    const req = run(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// Tabs of the same browser share the store. Each write is announced so the others
// drop their in-memory copy instead of later saving it over the newer data.
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null | undefined;
function tabs(): BroadcastChannel | null {
  if (channel !== undefined) return channel;
  channel = null;
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return channel;
  channel = new BroadcastChannel("galley-kv");
  channel.onmessage = (e) => { memory.delete(String(e.data)); listeners.forEach((l) => l()); };
  return channel;
}
export function onExternalChange(listener: () => void): () => void {
  tabs();
  listeners.add(listener);
  return () => { listeners.delete(listener); };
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
    } catch (e) {
      let used = false;
      try { used = ls?.getItem(USED_FLAG) === "1"; } catch { /* no flag */ }
      if (used) throw e; // saved data exists but can't be read right now
    }
    return null;
  },
  async setItem(key, value) {
    memory.set(key, value);
    try {
      await idb("readwrite", (s) => s.put(value, key));
      try { local()?.removeItem(key); } catch { /* nothing stale to clear */ }
    } catch {
      try { local()?.setItem(key, value); } catch { return; /* quota or private mode: memory only */ }
    }
    tabs()?.postMessage(key);
  },
};
