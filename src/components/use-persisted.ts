// One value kept in state and in the on-device store. Shared by every provider so
// they all get the same rules:
//   - changes made before the saved copy has loaded wait for it, then apply on top;
//   - if the saved copy can't be read, nothing is written over it. The app keeps
//     working from memory and StorageNotice says changes won't be kept;
//   - changes made in another tab of the web app show up here.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { onExternalChange } from "@/store/kv";

export type LoadStatus = "loading" | "ready" | "failed";
type Change<T> = (current: T) => T;

const RETRY_DELAYS_MS = [0, 300, 1500];

let anyFailed = false;
const failListeners = new Set<() => void>();
function reportFailed() {
  anyFailed = true;
  failListeners.forEach((l) => l());
}
/** True once any saved data couldn't be read this session. */
export function useStorageFailed(): boolean {
  return useSyncExternalStore(
    (l) => { failListeners.add(l); return () => { failListeners.delete(l); }; },
    () => anyFailed,
    () => false,
  );
}

export function usePersisted<T>(initial: T, load: () => Promise<T>, save: (value: T) => Promise<void>) {
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const latest = useRef(initial);
  const statusRef = useRef<LoadStatus>("loading");
  const queued = useRef<Change<T>[]>([]);
  // load/save/initial are module-level functions and constants, fixed for the provider's life.
  const io = useRef({ initial, load, save }).current;

  const write = useCallback((next: T) => {
    latest.current = next;
    setValue(next);
    if (statusRef.current === "ready") io.save(next).catch(() => {});
  }, [io]);

  useEffect(() => {
    let cancelled = false;
    const settle = (base: T, next: LoadStatus) => {
      statusRef.current = next;
      latest.current = base;
      setValue(base);
      setStatus(next);
      const changes = queued.current;
      queued.current = [];
      if (changes.length) write(changes.reduce((cur, change) => change(cur), base));
    };
    void (async () => {
      for (const delay of RETRY_DELAYS_MS) {
        if (delay) await new Promise((r) => setTimeout(r, delay));
        if (cancelled) return;
        try {
          const saved = await io.load();
          if (!cancelled) settle(saved, "ready");
          return;
        } catch { /* try again */ }
      }
      if (!cancelled) { settle(io.initial, "failed"); reportFailed(); }
    })();
    const stop = onExternalChange(() => {
      if (statusRef.current !== "ready") return;
      io.load().then((v) => { if (!cancelled) { latest.current = v; setValue(v); } }).catch(() => {});
    });
    return () => { cancelled = true; stop(); };
  }, [io, write]);

  const update = useCallback((change: Change<T>) => {
    if (statusRef.current === "loading") { queued.current.push(change); return; }
    const next = change(latest.current);
    if (next !== latest.current) write(next);
  }, [write]);

  return { value, status, update };
}
