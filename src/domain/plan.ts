// Plan a few nights from what you have. Greedy: each night take the best recipe
// for the *current* (simulated) pantry, then consume it so the next night doesn't
// double-count. Falls back to almost-makeable picks, collecting their missing
// items into a single shopping list (the "gaps").
import { Recipe, PantryItem, RecipeFilter } from "./types";
import { matchRecipes, makeableNow, almostMakeable, missingFrom } from "./matcher";
import { consume } from "./consume";

export interface PlanNight {
  recipe: Recipe;
  makeable: boolean;
  missing: string[]; // empty if fully makeable
}
export interface MealPlan {
  nights: PlanNight[];
  gaps: string[];    // unique shopping list across all almost-makeable nights
}

export function planMeals(
  pantry: PantryItem[],
  recipes: Recipe[],
  nights: number,
  opts: { filters?: RecipeFilter; now?: number } = {}
): MealPlan {
  const now = opts.now ?? Date.now();
  let sim = [...pantry];
  const used = new Set<string>();
  const out: PlanNight[] = [];

  for (let n = 0; n < nights; n++) {
    const ranked = matchRecipes(sim, recipes, { now, filters: opts.filters });
    const make = makeableNow(ranked).filter((r) => !used.has(r.recipe.id));
    let pick = make[0];
    let missing: string[] = [];

    if (!pick) {
      const almost = almostMakeable(ranked, 2).filter((r) => !used.has(r.recipe.id));
      if (almost[0]) { pick = almost[0]; missing = almost[0].missing; }
    }
    if (!pick) break;

    used.add(pick.recipe.id);
    out.push({ recipe: pick.recipe, makeable: missing.length === 0, missing });
    // only consume what you actually have (makeable picks); almost picks assume
    // you shop the gap, so consume after adding the gap conceptually:
    sim = consume(sim, pick.recipe);
  }

  return { nights: out, gaps: missingFrom(out.map((o) => ({ recipe: o.recipe, makeable: o.makeable, missing: o.missing, usesCount: 0, usesPerishable: 0, score: 0 }))) };
}
