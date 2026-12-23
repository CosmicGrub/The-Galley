// "I made this" — deduct a recipe's ingredients from the pantry so the next
// suggestion reflects reality. Staples and optional items are never consumed.
import { Recipe, PantryItem, Unit } from "./types";
import { normalize } from "./normalize";
import { convert } from "./convert";

interface Need { qty?: number; unit?: Unit }

// The same ingredient can appear twice ("butter" for the pan and the sauce):
// add the amounts up. Amounts that can't be compared count as "all of it".
function addNeed(a: Need | undefined, b: Need): Need {
  if (!a) return b;
  if (a.qty == null || b.qty == null || !a.unit || !b.unit) return {};
  const more = a.unit === b.unit ? b.qty : convert(b.qty, b.unit, a.unit);
  return more == null ? {} : { qty: a.qty + more, unit: a.unit };
}

export function consume(pantry: PantryItem[], recipe: Recipe): PantryItem[] {
  const needs = new Map<string, Need>();
  for (const ing of recipe.ingredients) {
    if (ing.staple || ing.optional) continue;
    const key = normalize(ing.name);
    needs.set(key, addNeed(needs.get(key), { qty: ing.qty, unit: ing.unit }));
  }

  const out: PantryItem[] = [];
  for (const item of pantry) {
    const key = normalize(item.name);
    const need = needs.get(key);
    if (!need) { out.push(item); continue; }

    // If both sides have a comparable quantity, decrement; otherwise treat the
    // pantry item as used up and drop it.
    if (item.qty != null && need.qty != null && item.unit && need.unit) {
      const inItemUnit = item.unit === need.unit ? need.qty : convert(need.qty, need.unit, item.unit);
      if (inItemUnit != null) {
        const remaining = Math.round((item.qty - inItemUnit) * 100) / 100;
        if (remaining > 0) out.push({ ...item, qty: remaining });
        // "egg" and "eggs" can be separate rows: only take the shortfall from the next.
        if (remaining >= 0) needs.delete(key);
        else needs.set(key, { qty: need.qty * (-remaining / inItemUnit), unit: need.unit });
        continue;
      }
    }
    needs.delete(key);
  }
  return out;
}
