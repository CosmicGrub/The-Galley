import React, { createContext, useEffect, useState, useCallback } from "react";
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

  const made = useCallback((recipe: Recipe) => {
    setPantry((cur) => {
      setUndoSnapshot(cur);                 // remember the pre-cook pantry
      const next = consume(cur, recipe);
      void savePantry(next);
      return next;
    });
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

  const has = useCallback(
    (name: string) => pantry.some((p) => p.name.toLowerCase() === name.toLowerCase()),
    [pantry]
  );

  return (
    <PantryContext.Provider value={{ pantry, ready, add, remove, has, made, undoMade, canUndo: undoSnapshot !== null }}>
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
