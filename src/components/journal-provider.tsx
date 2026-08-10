import React, { createContext, useEffect, useState, useCallback } from "react";
import { CookJournal, JournalEntry, addEntry, makeEntry, entriesFor as entriesForRecipe, timesCooked as timesCookedFor } from "@/domain/cookjournal";
import { loadCookJournal, saveCookJournal } from "@/store/storage";
import { Recipe } from "@/domain/types";

interface Ctx {
  journal: CookJournal;
  ready: boolean;
  logCook: (recipe: Recipe, extra?: { photoUri?: string; rating?: number; notes?: string }) => void;
  entriesFor: (recipeId: string) => JournalEntry[];
  timesCooked: (recipeId: string) => number;
}

const JournalContext = createContext<Ctx | null>(null);

const DEFAULT_JOURNAL: CookJournal = { entries: [] };

export function JournalProvider({ children }: { children: React.ReactNode }) {
  const [journal, setJournal] = useState<CookJournal>(DEFAULT_JOURNAL);
  const [ready, setReady] = useState(false);

  useEffect(() => { loadCookJournal().then((j) => { setJournal(j); setReady(true); }); }, []);

  // Builds and persists a JournalEntry for a just-finished cook. Does NOT call
  // pantry-provider's made() itself — the two callers (instant "I made this"
  // button, Cook Mode's final step) already call made() separately, exactly
  // as the instant button already does today. Keeps this provider
  // single-purpose (logging), per the design spec's "Provider" section.
  const logCook = useCallback((recipe: Recipe, extra?: { photoUri?: string; rating?: number; notes?: string }) => {
    setJournal((cur) => {
      const entry = makeEntry(recipe.id, recipe.title, extra);
      const next = addEntry(cur, entry);
      void saveCookJournal(next);
      return next;
    });
  }, []);

  const entriesFor = useCallback((recipeId: string) => entriesForRecipe(journal, recipeId), [journal]);

  const timesCooked = useCallback((recipeId: string) => timesCookedFor(journal, recipeId), [journal]);

  return (
    <JournalContext.Provider value={{ journal, ready, logCook, entriesFor, timesCooked }}>
      {children}
    </JournalContext.Provider>
  );
}

export function useJournal(): Ctx {
  // React.use reads context (preferred over useContext per Expo guidance).
  const c = React.use(JournalContext);
  if (!c) throw new Error("useJournal must be used within JournalProvider");
  return c;
}
