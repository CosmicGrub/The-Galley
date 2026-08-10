// Shelf-life lookup → powers auto-expiry dates when you add a perishable to the
// Pantry, so the matcher's "use what's expiring" ranking actually has data.
import { normalize } from "./normalize";
import { PRODUCE } from "../data/produce";

// Days at typical fridge/counter storage. Conservative on the short side.
const DAYS: Record<string, number> = {
  // dairy & eggs
  milk: 7, buttermilk: 10, "heavy cream": 7, "sour cream": 14, yogurt: 14,
  butter: 30, cheese: 14, parmesan: 30, egg: 21,
  // proteins
  chicken: 2, beef: 3, pork: 3, bacon: 7, fish: 2, tofu: 5, shrimp: 2,
  // produce (fallbacks; PRODUCE table below overrides with specifics)
  lettuce: 5, spinach: 5, "green onion": 7, herbs: 5, cilantro: 5, parsley: 7,
  mushroom: 5, "bell pepper": 7, cucumber: 7, zucchini: 5, broccoli: 5,
  carrot: 21, onion: 30, garlic: 60, potato: 30, lemon: 21, lime: 21,
  // pantry-ish perishables once opened
  "canned tomatoes": 5, "tomato sauce": 5, bread: 5, "cooked rice": 4,
};

// Build from the produce ripeness table too (keeps a single source where possible).
const PRODUCE_DAYS: Record<string, number> =
  Object.fromEntries(PRODUCE.map((p) => [normalize(p.name), p.shelfLifeDays]));

export function shelfLifeDays(name: string): number | undefined {
  const k = normalize(name);
  return PRODUCE_DAYS[k] ?? DAYS[k];
}

// Suggested expiry as epoch ms, or undefined if the item isn't a known perishable
// (in which case the Pantry treats it as a non-perishable staple).
export function defaultExpiry(name: string, from = Date.now()): number | undefined {
  const d = shelfLifeDays(name);
  return d == null ? undefined : from + d * 24 * 60 * 60 * 1000;
}

export function isPerishable(name: string): boolean {
  return shelfLifeDays(name) != null;
}
