// Parse free-text ingredient lines into structured ingredients.
// Handles "200 g pasta", "1/2 cup flour", "1 1/2 cups sugar", "2 eggs", "salt".
import { Unit, RecipeIngredient } from "./types";

const UNIT_SYNONYMS: Record<string, Unit> = {
  g: "g", gram: "g", grams: "g",
  kg: "kg", kilogram: "kg", kilograms: "kg",
  ml: "ml", milliliter: "ml", milliliters: "ml",
  l: "l", liter: "l", litre: "l", liters: "l", litres: "l",
  tsp: "tsp", teaspoon: "tsp", teaspoons: "tsp",
  tbsp: "tbsp", tbs: "tbsp", tablespoon: "tbsp", tablespoons: "tbsp",
  cup: "cup", cups: "cup",
  oz: "oz", ounce: "oz", ounces: "oz",
  lb: "lb", lbs: "lb", pound: "lb", pounds: "lb",
  pinch: "pinch", pinches: "pinch",
};

const VULGAR: Record<string, number> = {
  "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3,
  "⅛": 0.125, "⅜": 0.375, "⅝": 0.625, "⅞": 0.875,
};

// "1 1/2", "1½", "3/4", "0.5", "2" -> number | null
export function parseQuantity(raw: string): number | null {
  let s = raw.trim();
  if (!s) return null;
  // expand a trailing vulgar fraction glued to a number: "1½" -> "1 ½"
  for (const v of Object.keys(VULGAR)) s = s.replace(v, " " + v + " ");
  s = s.replace(/\s+/g, " ").trim();
  let total = 0, found = false;
  for (const tok of s.split(" ")) {
    if (tok in VULGAR) { total += VULGAR[tok]; found = true; continue; }
    if (/^\d+\/\d+$/.test(tok)) {
      const [a, b] = tok.split("/").map(Number);
      if (b) { total += a / b; found = true; }
      continue;
    }
    if (/^\d*\.?\d+$/.test(tok)) { total += parseFloat(tok); found = true; continue; }
    return found ? total : null; // hit a non-numeric token
  }
  return found ? Math.round(total * 1000) / 1000 : null;
}

export function parseIngredientLine(line: string): RecipeIngredient | null {
  const t = line.trim();
  if (!t) return null;
  // pull a leading quantity (number / fraction / mixed / vulgar)
  const m = t.match(/^([\d./\s½¼¾⅓⅔⅛⅜⅝⅞]+?)\s+(.*)$/);
  if (m) {
    const qty = parseQuantity(m[1]);
    if (qty != null) {
      let rest = m[2].trim();
      const firstWord = rest.split(/\s+/)[0].toLowerCase().replace(/\.$/, "");
      if (firstWord in UNIT_SYNONYMS) {
        const unit = UNIT_SYNONYMS[firstWord];
        const name = rest.slice(rest.indexOf(rest.split(/\s+/)[0]) + rest.split(/\s+/)[0].length).trim();
        return { name: name.toLowerCase(), qty, unit };
      }
      return { name: rest.toLowerCase(), qty, unit: "count" };
    }
  }
  return { name: t.toLowerCase() };
}

// Shopping-list de-dupe key: collapse aliases/plurals so "tomato" == "tomatoes".
export { normalize as shoppingKey } from "./normalize";
