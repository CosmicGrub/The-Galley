// Ingredient → allergen mapping — powers Allergen Shield verdicts (shield.ts)
// and the label checker. Structured like shelflife.ts's DAYS table: a
// Record<string, AllergenId[]> keyed by normalized ingredient name.
//
// Seeded with the 9 major allergens recognized under US labeling law (FALCPA +
// the 2021 FASTER Act's addition of sesame) — see the Allergen Shield design
// spec's "Non-goals" section for why this list and not the reference app's
// undocumented taxonomy.
//
// Coverage: every distinct ingredient name used across src/data/recipes.ts and
// src/data/cocktails.ts was checked against general food-allergen knowledge and
// added below when it plausibly carries one of the 9. Most ingredients (herbs,
// vegetables, plain grains, spices, spirits) intentionally have no entry — that
// is the correct answer for them, not a gap. An unmapped ingredient contributes
// no allergen match but is also excluded from ShieldVerdict.recognizedCount, so
// the UI can be honest about coverage instead of silently over- or
// under-claiming (see spec's "Unmapped-ingredient policy").
import { normalize } from "../domain/normalize";
import type { AllergenId } from "../domain/shield";

export const ALLERGEN_LABEL: Record<AllergenId, string> = {
  milk: "Milk", egg: "Egg", fish: "Fish", shellfish: "Shellfish",
  "tree-nut": "Tree nut", peanut: "Peanut", gluten: "Wheat/Gluten",
  soy: "Soy", sesame: "Sesame",
};

export const INGREDIENT_ALLERGENS: Record<string, AllergenId[]> = {
  // dairy (milk) — includes every cheese/dairy ingredient the recipe library
  // actually uses (cheese, parmesan, feta, mozzarella, yogurt, butter, milk)
  milk: ["milk"], butter: ["milk"], cheese: ["milk"], parmesan: ["milk"],
  yogurt: ["milk"], "heavy cream": ["milk"], feta: ["milk"], mozzarella: ["milk"],

  // egg — mayonnaise is standardly egg-yolk-emulsified (tuna-salad, coleslaw, BLT)
  egg: ["egg"], mayonnaise: ["egg"],

  // fish — "tuna" kept for label-checker coverage even though the recipe data
  // only ever writes the compound "canned tuna" (a distinct normalized key)
  salmon: ["fish"], tuna: ["fish"], "canned tuna": ["fish"],

  // shellfish — not used by any current recipe/cocktail, kept from the spec's
  // seed for label-checker coverage
  shrimp: ["shellfish"],

  // tree nut — coconut is on the FDA's official tree-nut list for allergen
  // labeling purposes (FALCPA), even though most tree-nut-allergic people
  // clinically tolerate it; this app follows the regulatory list per the
  // spec's own FALCPA anchor. Pesto is the classic Genovese recipe (pine nuts
  // + parmesan), so it also carries milk.
  "coconut milk": ["tree-nut"], pesto: ["tree-nut", "milk"],

  // peanut — not used by any current recipe/cocktail, kept from the spec's
  // seed for label-checker coverage
  peanut: ["peanut"], "peanut butter": ["peanut"],

  // gluten (wheat) — flour/pasta/bread are unambiguous. "soy sauce" below is
  // both gluten and soy. Deliberately NOT mapped: "noodles" (could be wheat,
  // rice, or glass-noodle — genuinely ambiguous, unlike "pasta"), "oats"
  // (naturally gluten-free; only a cross-contamination risk, not intrinsic),
  // and "tortilla" (corn vs. flour is a coin flip in this recipe set).
  flour: ["gluten"], pasta: ["gluten"], bread: ["gluten"],

  // soy — tofu is unambiguous; soy sauce below covers the other use.
  tofu: ["soy"],

  // sesame — sesame oil/tahini kept from the spec's seed; hummus is added
  // because standard hummus recipes (and the jarred kind) include tahini.
  // Key is "hummu" not "hummus": normalize()'s depluralizer strips the
  // trailing "s" off "hummus" (it doesn't special-case "-us" nouns), so that's
  // what allergensForIngredient("hummus") actually looks up.
  "sesame oil": ["sesame"], tahini: ["sesame"], hummu: ["sesame"],

  // multi-allergen: traditional soy sauce is brewed with wheat as well as soy
  "soy sauce": ["soy", "gluten"],
};

export function allergensForIngredient(name: string): AllergenId[] | undefined {
  return INGREDIENT_ALLERGENS[normalize(name)];
}
