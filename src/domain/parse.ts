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

// One written amount: "1 1/2", "1½", "1/2", "½", "0.5", "2". Also used by cook-step timers.
export const QTY_PATTERN = "(?:\\d+\\s+\\d+\\/\\d+|\\d+\\s*[½¼¾⅓⅔⅛⅜⅝⅞]|\\d+\\/\\d+|\\d*\\.?\\d+|[½¼¾⅓⅔⅛⅜⅝⅞])";
const LINE_RE = new RegExp(`^(${QTY_PATTERN})(?:\\s*[-–—]\\s*${QTY_PATTERN})?(\\s*)(\\S.*)$`);

export function parseIngredientLine(line: string): RecipeIngredient | null {
  const t = line.trim();
  if (!t) return null;
  const m = t.match(LINE_RE); // for a range ("2-3 eggs") the lower amount counts
  const qty = m ? parseQuantity(m[1]) : null;
  if (m && qty != null) {
    const [, , gap, rest] = m;
    const word = rest.match(/^([a-z]+)\.?(?=\s|$)/i);
    const unit = word ? UNIT_SYNONYMS[word[1].toLowerCase()] : undefined;
    const name = (unit ? rest.slice(word![0].length) : rest).trim().replace(/^of\s+/i, "").toLowerCase();
    if (unit && name) return { name, qty, unit };
    // "2 eggs" is a count; "2% milk" and "7up" are names.
    if (gap) return { name: rest.toLowerCase(), qty, unit: "count" };
  }
  return { name: t.toLowerCase() };
}

// Shopping-list de-dupe key: collapse aliases/plurals so "tomato" == "tomatoes".
export { normalize as shoppingKey } from "./normalize";
