// Native key-value store: expo-sqlite/kv-store (SQLite-backed, per EXPO_GUIDELINES).
// The web build resolves kv.web.ts instead (IndexedDB), because expo-sqlite on web
// needs WebAssembly + SharedArrayBuffer, which requires cross-origin-isolation
// headers that static hosts and iOS home-screen web apps can't reliably provide.
import Storage from "expo-sqlite/kv-store";

export interface KV {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export const kv: KV = {
  getItem: (key) => Storage.getItem(key),
  setItem: (key, value) => Storage.setItem(key, value),
};

/** Another tab changed the store. Only the web build has tabs, so this never fires here. */
export function onExternalChange(_listener: () => void): () => void {
  return () => {};
}
