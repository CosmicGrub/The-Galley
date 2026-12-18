import React, { createContext, useEffect, useState, useCallback, useRef } from "react";
import { PantryItem } from "@/domain/types";
import { loadPantry, savePantry, newItem } from "@/store/storage";
import { defaultExpiry, isPerishable } from "@/domain/shelflife";
import { consume } from "@/domain/consume";
import { Recipe } from "@/domain/types";

interface Ctx {
  pantry: PantryItem[];
  ready: boolean;
  add: (name: string, opts?: Partial<PantryItem>) => void;
  remove: (name: string) => void;
  /** Patch one item in place (expiry, quantity…). Matches by name, case-insensitively. */
  update: (name: string, patch: (item: PantryItem) => PantryItem) => void;
  has: (name: string) => boolean;
  made: (recipe: Recipe) => void;   // "I made this" → deduct ingredients
  undoMade: () => void;              // restore the pantry from before the last "made"
  canUndo: boolean;
}

const PantryContext = createContext<Ctx | null>(null);

export function PantryProvider({ children }: { children: React.ReactNode }) {
  const [pantry, setPantry] = useState<PantryItem[]>([]);
  const [ready, setReady] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<PantryItem[] | null>(null);

  useEffect(() => { loadPantry().then((p) => { setPantry(p); setReady(true); }); }, []);

  const persist = useCallback((next: PantryItem[]) => {
    setPantry(next);
    void savePantry(next);
  }, []);

  const add = useCallback((name: string, opts?: Partial<PantryItem>) => {
    const n = name.trim();
    if (!n) return;
    // Auto-fill perishable + expiry from the shelf-life table unless caller overrides.
    const auto: Partial<PantryItem> = {};
    if (opts?.expiresAt == null) {
      const exp = defaultExpiry(n);
      if (exp != null) { auto.perishable = true; auto.expiresAt = exp; }
    }
    setPantry((cur) => {
      const next = [...cur.filter((p) => p.name.toLowerCase() !== n.toLowerCase()), newItem(n, { ...auto, ...opts })];
      void savePantry(next);
      return next;
    });
  }, []);

  // Mirror of the latest pantry so "made" can snapshot + consume without
  // nesting a setState inside another setState updater (updaters must be pure;
  // React may run them twice in StrictMode / concurrent renders).
  const latest = useRef<PantryItem[]>([]);
  latest.current = pantry;

  const made = useCallback((recipe: Recipe) => {
    const cur = latest.current;
    const next = consume(cur, recipe);
    setUndoSnapshot(cur);                   // remember the pre-cook pantry
    latest.current = next;
    setPantry(next);
    void savePantry(next);
  }, []);

  const undoMade = useCallback(() => {
    setUndoSnapshot((snap) => {
      if (snap) { setPantry(snap); void savePantry(snap); }
      return null;
    });
  }, []);

  const remove = useCallback((name: string) => {
    setPantry((cur) => {
      const next = cur.filter((p) => p.name.toLowerCase() !== name.toLowerCase());
      void savePantry(next);
      return next;
    });
  }, []);

  const update = useCallback((name: string, patch: (item: PantryItem) => PantryItem) => {
    const key = name.toLowerCase();
    setPantry((cur) => {
      const next = cur.map((p) => (p.name.toLowerCase() === key ? patch(p) : p));
      void savePantry(next);
      return next;
    });
  }, []);

  const has = useCallback(
    (name: string) => pantry.some((p) => p.name.toLowerCase() === name.toLowerCase()),
    [pantry]
  );

  return (
    <PantryContext.Provider value={{ pantry, ready, add, remove, update, has, made, undoMade, canUndo: undoSnapshot !== null }}>
      {children}
    </PantryContext.Provider>
  );
}

export function usePantry(): Ctx {
  // React.use reads context (preferred over useContext per Expo guidance).
  const c = React.use(PantryContext);
  if (!c) throw new Error("usePantry must be used within PantryProvider");
  return c;
}
