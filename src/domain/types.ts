// Galley — core domain types. Pure data, no React, no platform deps.
// The Pantry is the shared state every tool reads from.

export type CookingMethod =
  | "stove" | "oven" | "toaster" | "toaster-oven" | "air-fryer"
  | "microwave" | "grill" | "blender" | "no-cook";

export type Unit =
  | "g" | "kg" | "ml" | "l" | "tsp" | "tbsp" | "cup" | "oz" | "lb" | "count" | "pinch";

export interface PantryItem {
  name: string;          // normalized canonical name (see normalize.ts)
  qty?: number;
  unit?: Unit;
  addedAt: number;       // epoch ms
  perishable?: boolean;
  expiresAt?: number;    // epoch ms — drives "use this first" ranking
}

export interface RecipeIngredient {
  name: string;          // canonical name
  qty?: number;
  unit?: Unit;
  staple?: boolean;      // salt, oil, water — assumed on hand if user opts in
  optional?: boolean;    // garnishes etc. never block a match
}

export interface Recipe {
  id: string;
  title: string;
  servings: number;
  minutes: number;
  tags: string[];        // "dinner", "vegetarian", "vegan", "quick"...
  method?: CookingMethod[]; // equipment/technique — drives the method filter
  ingredients: RecipeIngredient[];
  steps: string[];
}

// Filters the Cook screen passes into the matcher.
export interface RecipeFilter {
  maxMinutes?: number;           // "quick" / time budget
  methods?: CookingMethod[];     // only recipes that can be made with these
  diets?: string[];              // recipe.tags must include each diet
}


// What the Cook matcher returns for a single candidate.
export interface MatchResult {
  recipe: Recipe;
  makeable: boolean;     // every required ingredient is on hand
  missing: string[];     // required ingredients you DON'T have
  usesCount: number;     // how many of your pantry items it consumes
  usesPerishable: number;// how many about-to-expire items it uses
  score: number;         // higher = better suggestion
}

export interface Substitution {
  sub: string;           // what to use instead
  ratio: string;         // human ratio, e.g. "1 cup buttermilk = 1 cup milk + 1 tbsp vinegar"
  note?: string;
}

export interface ProduceGuide {
  name: string;
  ripeSigns: string;
  ripenFaster: string;
  storage: string;
  shelfLifeDays: number;
}
