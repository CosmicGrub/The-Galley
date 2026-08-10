import { Substitution } from "./types";
import { normalize } from "./normalize";

// Starter substitution knowledge. In a shipping build this table is the product's
// moat — curated, sourced, expanded. The lookup itself is trivial.
const SUBS: Record<string, Substitution[]> = {
  "buttermilk": [
    { sub: "milk + acid", ratio: "1 cup buttermilk = 1 cup milk + 1 tbsp lemon juice or vinegar", note: "Let sit 5 min until curdled." },
    { sub: "plain yogurt", ratio: "1 cup buttermilk = 1 cup yogurt thinned with a little milk" },
  ],
  "egg": [
    { sub: "flax egg", ratio: "1 egg = 1 tbsp ground flax + 3 tbsp water", note: "Rest 5 min. Best in baking, not custards." },
    { sub: "unsweetened applesauce", ratio: "1 egg = 1/4 cup applesauce", note: "Adds moisture; for cakes/muffins." },
  ],
  "butter": [
    { sub: "oil", ratio: "1 cup butter = 3/4 cup neutral oil", note: "For baking; texture changes slightly." },
  ],
  "garlic": [
    { sub: "garlic powder", ratio: "1 fresh clove = 1/8 tsp garlic powder" },
  ],
  "sour cream": [
    { sub: "greek yogurt", ratio: "1:1 swap", note: "Nearly identical in dips and baking." },
  ],
  "heavy cream": [
    { sub: "milk + butter", ratio: "1 cup cream = 3/4 cup milk + 1/4 cup melted butter", note: "Won't whip, but fine for sauces." },
  ],
  "brown sugar": [
    { sub: "white sugar + molasses", ratio: "1 cup brown sugar = 1 cup white sugar + 1 tbsp molasses" },
  ],
  "lemon": [
    { sub: "lime", ratio: "1:1 swap", note: "Slightly different but works in most dishes." },
    { sub: "vinegar", ratio: "1 tsp lemon juice = 1/2 tsp white vinegar", note: "For acidity only, not flavor." },
  ],
};

export function findSwaps(name: string): Substitution[] {
  return SUBS[normalize(name)] ?? [];
}
