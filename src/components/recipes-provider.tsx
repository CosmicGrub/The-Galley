import React, { createContext, useCallback, useMemo } from "react";
import { Recipe } from "@/domain/types";
import { RECIPES } from "@/data/recipes";
import { usePersisted } from "@/components/use-persisted";
import { loadUserRecipes, saveUserRecipes } from "@/store/storage";

interface Ctx {
  recipes: Recipe[];        // built-in + user, deduped by id
  userRecipes: Recipe[];
  ready: boolean;
  addRecipe: (r: Recipe) => void;
  removeRecipe: (id: string) => void;
}
const RecipesContext = createContext<Ctx | null>(null);

const EMPTY: Recipe[] = [];
const BUILTIN_IDS = new Set(RECIPES.map((r) => r.id));

export function RecipesProvider({ children }: { children: React.ReactNode }) {
  const { value: userRecipes, status, update } = usePersisted<Recipe[]>(EMPTY, loadUserRecipes, saveUserRecipes);

  const addRecipe = useCallback((r: Recipe) => update((cur) => [...cur.filter((x) => x.id !== r.id), r]), [update]);
  const removeRecipe = useCallback((id: string) => update((cur) => cur.filter((x) => x.id !== id)), [update]);

  const recipes = useMemo(() => [...RECIPES, ...userRecipes.filter((r) => !BUILTIN_IDS.has(r.id))], [userRecipes]);

  return <RecipesContext.Provider value={{ recipes, userRecipes, ready: status !== "loading", addRecipe, removeRecipe }}>{children}</RecipesContext.Provider>;
}
export function useRecipes(): Ctx {
  const c = React.use(RecipesContext);
  if (!c) throw new Error("useRecipes must be used within RecipesProvider");
  return c;
}
