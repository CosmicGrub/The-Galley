// "I made this" — deduct a recipe's ingredients from the pantry so the next
// suggestion reflects reality. Staples and optional items are never consumed.
import { Recipe, PantryItem } from "./types";
import { normalize } from "./normalize";
import { convert } from "./convert";

export function consume(pantry: PantryItem[], recipe: Recipe): PantryItem[] {
  const used = new Map<string, { qty?: number; unit?: string }>();
  for (const ing of recipe.ingredients) {
    if (ing.staple || ing.optional) continue;
    used.set(normalize(ing.name), { qty: ing.qty, unit: ing.unit });
  }

  const out: PantryItem[] = [];
  for (const item of pantry) {
    const need = used.get(normalize(item.name));
    if (!need) { out.push(item); continue; }

    // If both sides have a comparable quantity, decrement; otherwise treat the
    // pantry item as used up and drop it.
    if (item.qty != null && need.qty != null && item.unit && need.unit) {
      const needInItemUnit =
        item.unit === need.unit ? need.qty : convert(need.qty, need.unit as any, item.unit as any);
      if (needInItemUnit != null) {
        const remaining = Math.round((item.qty - needInItemUnit) * 100) / 100;
        if (remaining > 0) out.push({ ...item, qty: remaining });
        continue; // consumed (fully or partially handled)
      }
    }
    // no usable quantities → consider it used up (drop it)
  }
  return out;
}
