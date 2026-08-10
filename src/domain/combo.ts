// "Use it all" — pick a small set of recipes that together clear the most of
// your fridge. Greedy maximum-coverage over makeable recipes.
import { Recipe, PantryItem } from "./types";
import { matchRecipes, makeableNow } from "./matcher";
import { normalize } from "./normalize";

export interface ComboResult {
  combo: Recipe[];
  covered: string[];   // pantry items the combo uses
  leftover: string[];  // pantry items still unused
}

export function useItAll(
  pantry: PantryItem[],
  recipes: Recipe[],
  maxRecipes = 3,
  now = Date.now()
): ComboResult {
  const pantryKeys = new Set(pantry.map((p) => normalize(p.name)));
  const makeable = makeableNow(matchRecipes(pantry, recipes, { now }));

  const covered = new Set<string>();
  const combo: Recipe[] = [];
  const pool = [...makeable];

  while (combo.length < maxRecipes) {
    let best: { r: Recipe; gain: number } | null = null;
    for (const m of pool) {
      if (combo.includes(m.recipe)) continue;
      const adds = m.recipe.ingredients
        .filter((i) => !i.staple && !i.optional)
        .map((i) => normalize(i.name))
        .filter((k) => pantryKeys.has(k) && !covered.has(k));
      const gain = new Set(adds).size;
      if (gain > 0 && (!best || gain > best.gain)) best = { r: m.recipe, gain };
    }
    if (!best) break;
    combo.push(best.r);
    for (const i of best.r.ingredients)
      if (!i.staple && !i.optional && pantryKeys.has(normalize(i.name)))
        covered.add(normalize(i.name));
  }

  const leftover = [...pantryKeys].filter((k) => !covered.has(k));
  return { combo, covered: [...covered], leftover };
}
