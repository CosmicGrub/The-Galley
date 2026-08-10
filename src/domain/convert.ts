// Unit conversion + recipe scaling. Powers Swap's "I only have 600g of flour —
// scale the rest" (the reverse-scale that nobody productizes) and Tare's math.

import { Unit, Recipe } from "./types";

// Base units: volume -> ml, weight -> g. Count/pinch are not convertible.
const VOLUME: Partial<Record<Unit, number>> = {
  ml: 1, l: 1000, tsp: 4.92892, tbsp: 14.7868, cup: 236.588, oz: 29.5735 /* fl oz */,
};
const WEIGHT: Partial<Record<Unit, number>> = {
  g: 1, kg: 1000, oz: 28.3495, lb: 453.592,
};

export function convert(qty: number, from: Unit, to: Unit): number | null {
  if (from === to) return qty;
  if (from in VOLUME && to in VOLUME) return (qty * VOLUME[from]!) / VOLUME[to]!;
  if (from in WEIGHT && to in WEIGHT) return (qty * WEIGHT[from]!) / WEIGHT[to]!;
  // 'oz' is ambiguous (fluid vs weight); we treat it as weight here unless the
  // other unit is clearly volume. Cross volume<->weight needs density: refuse.
  return null;
}

export function scaleRecipe(recipe: Recipe, factor: number): Recipe {
  return {
    ...recipe,
    servings: Math.round(recipe.servings * factor * 100) / 100,
    ingredients: recipe.ingredients.map((i) => ({
      ...i,
      qty: i.qty != null ? Math.round(i.qty * factor * 100) / 100 : i.qty,
    })),
  };
}

// Reverse scale: "I have `haveQty haveUnit` of `anchor` — scale everything to fit."
// Returns the scaled recipe + the factor, or null if the anchor isn't found /
// units can't be reconciled.
export function reverseScale(
  recipe: Recipe,
  anchor: string,
  haveQty: number,
  haveUnit: Unit
): { factor: number; recipe: Recipe } | null {
  const ing = recipe.ingredients.find(
    (i) => i.name.toLowerCase() === anchor.toLowerCase()
  );
  if (!ing || ing.qty == null || ing.unit == null) return null;
  let needInHaveUnit = ing.qty;
  if (ing.unit !== haveUnit) {
    const c = convert(ing.qty, ing.unit, haveUnit);
    if (c == null) return null;
    needInHaveUnit = c;
  }
  if (needInHaveUnit === 0) return null;
  const factor = haveQty / needInHaveUnit;
  return { factor: Math.round(factor * 1000) / 1000, recipe: scaleRecipe(recipe, factor) };
}
