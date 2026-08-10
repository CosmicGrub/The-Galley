import React, { createContext, useCallback, useEffect, useState } from "react";
import { Recipe } from "@/domain/types";
import { RECIPES } from "@/data/recipes";
import { loadUserRecipes, saveUserRecipes } from "@/store/storage";

interface Ctx {
  recipes: Recipe[];        // built-in + user, deduped by id
  userRecipes: Recipe[];
  ready: boolean;
  addRecipe: (r: Recipe) => void;
  removeRecipe: (id: string) => void;
}
const RecipesContext = createContext<Ctx | null>(null);

export function RecipesProvider({ children }: { children: React.ReactNode }) {
  const [userRecipes, setUser] = useState<Recipe[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => { loadUserRecipes().then((r) => { setUser(r); setReady(true); }); }, []);

  const addRecipe = useCallback((r: Recipe) => {
    setUser((cur) => { const next = [...cur.filter((x) => x.id !== r.id), r]; void saveUserRecipes(next); return next; });
  }, []);
  const removeRecipe = useCallback((id: string) => {
    setUser((cur) => { const next = cur.filter((x) => x.id !== id); void saveUserRecipes(next); return next; });
  }, []);

  const builtinIds = new Set(RECIPES.map((r) => r.id));
  const recipes = [...RECIPES, ...userRecipes.filter((r) => !builtinIds.has(r.id))];

  return <RecipesContext.Provider value={{ recipes, userRecipes, ready, addRecipe, removeRecipe }}>{children}</RecipesContext.Provider>;
}
export function useRecipes(): Ctx {
  const c = React.use(RecipesContext);
  if (!c) throw new Error("useRecipes must be used within RecipesProvider");
  return c;
}
