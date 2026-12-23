// The matcher — Galley's flagship logic powering Cook (one fully-makeable recipe from your pantry).
//
// Design intent (the "Leftover Roulette" ethos):
//   1. Prefer things you can FULLY make right now (no "you're missing one ingredient" teases).
//   2. Among those, prefer recipes that USE UP what you have — especially things about to spoil.
//   3. Return ONE suggestion, with deterministic "spin again" to walk the ranked list.

import { Recipe, PantryItem, MatchResult, RecipeIngredient, RecipeFilter } from "./types";
import { normalize } from "./normalize";
import { isExpired } from "./expiry";

interface MatchOptions {
  assumeStaples?: boolean; // treat salt/oil/water as always on hand
  now?: number;            // for perishable scoring / testability
  filters?: RecipeFilter;  // diet / time / cooking-method constraints
}

function isRequired(i: RecipeIngredient): boolean {
  return !i.optional;
}

// Apply the Cook-screen filters (diet / max time / cooking method) before scoring.
export function applyFilters(recipes: Recipe[], f?: RecipeFilter): Recipe[] {
  if (!f) return recipes;
  return recipes.filter((r) => {
    if (f.maxMinutes != null && r.minutes > f.maxMinutes) return false;
    if (f.diets && f.diets.length && !f.diets.every((d) => r.tags.includes(d))) return false;
    if (f.methods && f.methods.length) {
      const m = r.method ?? ["stove"];
      // recipe is allowed only if EVERY method it needs is available to the user
      if (!m.every((needed) => f.methods!.includes(needed))) return false;
    }
    return true;
  });
}

export function matchRecipes(
  pantry: PantryItem[],
  recipes: Recipe[],
  opts: MatchOptions = {}
): MatchResult[] {
  const now = opts.now ?? Date.now();
  const assumeStaples = opts.assumeStaples ?? true;
  const pool = applyFilters(recipes, opts.filters);

  // normalized pantry lookup + which items are "about to expire" (<= 3 days)
  const have = new Map<string, PantryItem>();
  for (const p of pantry) have.set(normalize(p.name), p);
  const SOON = 3 * 24 * 60 * 60 * 1000;

  const results: MatchResult[] = pool.map((recipe) => {
    const required = recipe.ingredients.filter(isRequired);
    const missing: string[] = [];
    let usesCount = 0;
    let usesPerishable = 0;

    for (const ing of required) {
      const key = normalize(ing.name);
      if (have.has(key)) {
        usesCount++;
        const item = have.get(key)!;
        // Food that's already expired earns no "use it up" bonus.
        if (item.perishable && item.expiresAt && item.expiresAt - now <= SOON && !isExpired(item, now)) {
          usesPerishable++;
        }
      } else if (assumeStaples && ing.staple) {
        // assumed on hand; doesn't count as "using" the fridge
      } else {
        missing.push(ing.name);
      }
    }

    const makeable = missing.length === 0;
    // Score: makeable dominates; then fewest missing; then most pantry used;
    // then a strong bonus for clearing soon-to-expire items.
    const score =
      (makeable ? 1000 : 0) -
      missing.length * 50 +
      usesCount * 5 +
      usesPerishable * 20;

    return { recipe, makeable, missing, usesCount, usesPerishable, score };
  });

  results.sort((a, b) => b.score - a.score || a.recipe.title.localeCompare(b.recipe.title));
  return results;
}

// Pick ONE. `spin` advances deterministically through the ranked list (wraps).
export function pickOne(ranked: MatchResult[], spin = 0): MatchResult | null {
  if (ranked.length === 0) return null;
  return ranked[spin % ranked.length];
}

// Convenience: only the recipes you can fully make right now.
export function makeableNow(ranked: MatchResult[]): MatchResult[] {
  return ranked.filter((r) => r.makeable);
}

// Opt-in "you're almost there" list: recipes missing between 1 and `maxMissing`
// required items. Sorted by fewest missing, then by how much of your pantry they
// use. This feeds the shopping list — it never pollutes the main Cook suggestion.
export function almostMakeable(ranked: MatchResult[], maxMissing = 1): MatchResult[] {
  return ranked
    .filter((r) => r.missing.length > 0 && r.missing.length <= maxMissing)
    .sort(
      (a, b) =>
        a.missing.length - b.missing.length ||
        b.usesCount - a.usesCount ||
        a.recipe.title.localeCompare(b.recipe.title)
    );
}

// The unique shopping list implied by a set of (almost-makeable) results.
export function missingFrom(results: MatchResult[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of results)
    for (const m of r.missing) {
      const k = normalize(m);
      if (!seen.has(k)) { seen.add(k); out.push(m); }
    }
  return out;
}
