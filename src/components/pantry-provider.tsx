import React, { createContext, useState, useCallback } from "react";
import { usePersisted } from "@/components/use-persisted";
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
  undoMade: () => void;              // restore the pantry from before the last "made"; any later edit ends it
  canUndo: boolean;
}

const PantryContext = createContext<Ctx | null>(null);

const EMPTY: PantryItem[] = [];

export function PantryProvider({ children }: { children: React.ReactNode }) {
  const { value: pantry, status, update: change } = usePersisted<PantryItem[]>(EMPTY, loadPantry, savePantry);
  const [undo, setUndo] = useState<{ before: PantryItem[]; after: PantryItem[] } | null>(null);

  const add = useCallback((name: string, opts?: Partial<PantryItem>) => {
    const n = name.trim();
    if (!n) return;
    // Auto-fill perishable + expiry from the shelf-life table unless caller overrides.
    const auto: Partial<PantryItem> = {};
    if (opts?.expiresAt == null) {
      const exp = defaultExpiry(n);
      if (exp != null) { auto.perishable = true; auto.expiresAt = exp; }
    }
    change((cur) => [...cur.filter((p) => p.name.toLowerCase() !== n.toLowerCase()), newItem(n, { ...auto, ...opts })]);
  }, [change]);

  const made = useCallback((recipe: Recipe) => {
    change((cur) => {
      const after = consume(cur, recipe);
      setUndo({ before: cur, after });
      return after;
    });
  }, [change]);

  // Undo only puts back the pantry it knows: once anything else has changed,
  // restoring the old copy would silently lose that change.
  const undoMade = useCallback(() => {
    if (undo) change((cur) => (cur === undo.after ? undo.before : cur));
    setUndo(null);
  }, [change, undo]);

  const remove = useCallback((name: string) => {
    change((cur) => cur.filter((p) => p.name.toLowerCase() !== name.toLowerCase()));
  }, [change]);

  const update = useCallback((name: string, patch: (item: PantryItem) => PantryItem) => {
    const key = name.toLowerCase();
    change((cur) => cur.map((p) => (p.name.toLowerCase() === key ? patch(p) : p)));
  }, [change]);

  const has = useCallback(
    (name: string) => pantry.some((p) => p.name.toLowerCase() === name.toLowerCase()),
    [pantry]
  );

  return (
    <PantryContext.Provider value={{ pantry, ready: status !== "loading", add, remove, update, has, made, undoMade, canUndo: undo !== null && undo.after === pantry }}>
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
