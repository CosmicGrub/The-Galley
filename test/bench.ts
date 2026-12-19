// Engine benchmark: the work Galley does on every Cook / Plan / Use-it-all render.
// Run: npm run bench   (Node; same TypeScript the phones run through Hermes/JSC)
// Prints median and p95 per operation for the bundled recipes and for a 6x
// stress set (~300 recipes, i.e. a heavy user-recipe library).
import { matchRecipes, pickOne, makeableNow, almostMakeable } from "../src/domain/matcher";
import { planMeals } from "../src/domain/plan";
import { useItAll } from "../src/domain/combo";
import { verdictForRecipe, ShieldProfile } from "../src/domain/shield";
import { findSwaps } from "../src/domain/swap";
import { RECIPES } from "../src/data/recipes";
import { PantryItem, Recipe } from "../src/domain/types";

const now = Date.UTC(2026, 11, 19);
const names = [
  "egg", "pasta", "garlic", "butter", "cheese", "onion", "rice", "canned tomatoes", "chickpeas", "bacon",
  "green onion", "lemon", "milk", "flour", "olive oil", "spinach", "tomato", "mozzarella", "chicken", "potato",
  "carrot", "bread", "yogurt", "honey", "soy sauce", "ginger", "bell pepper", "black beans", "tortilla", "avocado",
];
const pantry: PantryItem[] = names.map((name, i) => ({ name, addedAt: now - i * 3600_000, expiresAt: now + ((i % 9) + 1) * 86400_000 }));
const stress: Recipe[] = Array.from({ length: 6 }, (_, k) => RECIPES.map((r) => ({ ...r, id: `${r.id}-${k}` }))).flat();
const shield: ShieldProfile = { avoid: ["peanut", "shellfish", "gluten"], severities: {}, customRules: [] };

function bench(label: string, fn: () => unknown, iterations = 300) {
  for (let i = 0; i < 20; i++) fn(); // warm the JIT
  const t: number[] = [];
  for (let i = 0; i < iterations; i++) {
    const s = performance.now(); fn(); t.push(performance.now() - s);
  }
  t.sort((a, b) => a - b);
  const q = (p: number) => t[Math.min(t.length - 1, Math.floor(p * t.length))];
  console.log(`  ${label.padEnd(44)} median ${q(0.5).toFixed(3).padStart(7)} ms   p95 ${q(0.95).toFixed(3).padStart(7)} ms`);
  return q(0.95);
}

const worst: number[] = [];
for (const [setName, set] of [[`bundled (${RECIPES.length} recipes)`, RECIPES], [`stress (${stress.length} recipes)`, stress]] as const) {
  console.log(`\n[${setName}, ${pantry.length} pantry items]`);
  worst.push(bench("Cook: match + rank + pick one", () => pickOne(matchRecipes(pantry, set, { now, assumeStaples: true }), 0)));
  worst.push(bench("Cook: makeable + one-away lists", () => { const r = matchRecipes(pantry, set, { now }); makeableNow(r); almostMakeable(r); }));
  worst.push(bench("Cook: Shield verdict for every recipe", () => set.forEach((r) => verdictForRecipe(r, shield))));
  worst.push(bench("Plan: 5 nights + shopping gaps", () => planMeals(pantry, set, 5, { now })));
  worst.push(bench("Use it all: best 3-recipe combo", () => useItAll(pantry, set, 3, now), 100));
  worst.push(bench("Kitchen: swap lookup", () => findSwaps("buttermilk")));
}

// One 120 Hz frame is 8.3 ms. Engine work happens on user actions, not per
// frame, but staying well under one frame means taps never visibly stall.
const max = Math.max(...worst);
console.log(`\nSlowest p95: ${max.toFixed(2)} ms (budget: 8.3 ms = one 120 Hz frame on this machine)`);
if (max > 8.3) { console.log("BUDGET EXCEEDED"); process.exit(1); }
