# Allergen Shield — Round 1 design

**Status:** approved by user 2026-08-09, pending spec review
**Author:** Claude Code (this session)
**Repo:** CosmicGrub/The-Galley · codebase: Expo/React Native app at `C:\Users\User\Galley`

## Context

Galley currently exists as two divergent implementations:

1. **The canonical codebase** (this repo) — React Native + Expo Router + TypeScript,
   NativeTabs (Cook/Pantry/Tare/Kitchen/Plan), a pure unit-tested domain engine
   under `src/domain/`, `expo-sqlite/kv-store` persistence.
2. **A hand-rolled single-file HTML/JS app** wrapped in a minimal WebView Android
   shell (not the base for this project, kept only as a feature reference) — has an
   entire **Allergen Shield** subsystem the canonical app lacks: a personal
   avoid-list with per-allergen severity, custom block/warn terms, a rule engine
   that explains *why* a recipe is or isn't safe, and a pasted-ingredient-list
   label checker. This was the app's stated core identity ("allergen-shield
   companion app") in the reference implementation.

The user asked to merge the two, prioritized subsystem by subsystem. This spec
covers **Round 1: Allergen Shield + label checker only.** Guest-hosting/combined
shields, the menu builder, cook journal + photos, vision-API/OCR pantry import,
and reminders are explicitly **out of scope** for this round — separate future
rounds, each getting its own spec.

## Goals

- Users can build a personal allergen/ingredient avoid-list with two severity
  levels, plus free-text custom block/warn rules (e.g. a specific additive or
  brand-name ingredient not covered by the standard allergen list).
- Every recipe surfaced in Cook carries a safety verdict against that profile;
  recipes the profile marks `avoid` are excluded from suggestions by default,
  `caution` ones still appear but are visibly badged.
- A "why" explanation is available for any recipe's verdict.
- A standalone label checker lets the user paste a packaged-food ingredient list
  and get the same verdict treatment, independent of the recipe database.

## Non-goals (Round 1)

- Multi-person/guest profiles or combining allergies across people.
- Any change to `src/domain/matcher.ts`'s scoring/ranking logic itself — the
  Shield filters/annotates matcher output, it does not change how matching
  works.
- Reproducing the reference app's exact allergen taxonomy. That taxonomy lives
  inside a ~650KB minified/bundled engine blob in the reference app that was
  explicitly out of scope for its own prior audit, and it wasn't inspected here
  either — decompiling it is unwarranted effort for what's a well-standardized
  list. **Decision:** seed with the 9 major allergens recognized under US
  labeling law (FALCPA + the 2021 FASTER Act's addition of sesame): milk, egg,
  fish, shellfish, tree nut, peanut, wheat/gluten, soy, sesame. This is a
  reasonable, defensible default and can be extended later without a schema
  change (`AllergenId` stays a plain string type, not a closed enum).

## Data model

New file `src/domain/shield.ts` (pure, no React/platform deps, matches the
existing `matcher.ts`/`combo.ts` style):

```ts
export type AllergenId = string; // e.g. "milk" | "egg" | "peanut" | ... (open set, see Non-goals)
export type Severity = "caution" | "avoid";

export interface CustomRule {
  term: string;              // free-text, matched case-insensitively as a substring
  action: "warn" | "block";  // warn ~ caution severity, block ~ avoid severity
}

export interface ShieldProfile {
  avoid: AllergenId[];                        // allergens the user is avoiding
  severities: Partial<Record<AllergenId, Severity>>; // per-allergen override; unset = "avoid" (strictest default)
  customRules: CustomRule[];
}

export type ShieldStatus = "safe" | "caution" | "avoid";

export interface ShieldVerdict {
  status: ShieldStatus;
  matchedAllergens: AllergenId[];   // which of the user's avoided allergens were found
  matchedCustomRules: CustomRule[]; // which custom rules fired
  reasons: string[];                // human-readable lines for the "why" sheet
  recognizedCount: number;          // ingredients Galley could map to an allergen (or confidently map to none)
  totalCount: number;               // total ingredients checked
}
```

`totalCount`/`recognizedCount` exist so the UI can be honest about partial
coverage (see "Ingredient → allergen mapping" below) without inventing a
fourth status. When `recognizedCount < totalCount`, the "why" sheet appends a
softened disclaimer instead of the reference app's flat "all ingredients
recognized" claim (which our smaller seed dataset can't yet guarantee).

## Ingredient → allergen mapping

New file `src/data/allergens.ts`, structured exactly like `src/domain/shelflife.ts`'s
`DAYS` table: a `Record<string, AllergenId[]>` keyed by **normalized** ingredient
name (via the existing `normalize()` from `src/domain/normalize.ts`), plus the
small `ALLERGEN_LABEL: Record<AllergenId, string>` display-name map.

```ts
export const ALLERGEN_LABEL: Record<AllergenId, string> = {
  milk: "Milk", egg: "Egg", fish: "Fish", shellfish: "Shellfish",
  "tree-nut": "Tree nut", peanut: "Peanut", gluten: "Wheat/Gluten",
  soy: "Soy", sesame: "Sesame",
};

export const INGREDIENT_ALLERGENS: Record<string, AllergenId[]> = {
  egg: ["egg"], milk: ["milk"], butter: ["milk"], cheese: ["milk"],
  parmesan: ["milk"], yogurt: ["milk"], "heavy cream": ["milk"],
  shrimp: ["shellfish"], flour: ["gluten"], pasta: ["gluten"], bread: ["gluten"],
  "soy sauce": ["soy", "gluten"], tofu: ["soy"], peanut: ["peanut"],
  "peanut butter": ["peanut"], "sesame oil": ["sesame"], tahini: ["sesame"],
  salmon: ["fish"], tuna: ["fish"],
  // ... implementation must cross-reference every ingredient name across
  // src/data/recipes.ts and src/data/cocktails.ts for coverage; this is an
  // illustrative seed, not the full table.
};

export function allergensForIngredient(name: string): AllergenId[] | undefined {
  return INGREDIENT_ALLERGENS[normalize(name)];
}
```

**Unmapped-ingredient policy:** an ingredient with no entry contributes *no*
allergen match (optimistic default — consistent with how the matcher already
treats unrecognized ingredient names) but is excluded from `recognizedCount`,
so coverage gaps surface honestly in the UI rather than silently.

## Rule engine behavior

`verdictForRecipe(recipe: Recipe, profile: ShieldProfile): ShieldVerdict`:

1. For each `recipe.ingredients[i]`, look up `allergensForIngredient(ingredient.name)`.
   - If any returned allergen is in `profile.avoid` with effective severity
     `"avoid"` (explicit override, or no override — default is `"avoid"`,
     the strictest option), record it and set status candidate to `avoid`.
   - If effective severity is `"caution"`, set status candidate to `caution`
     (unless already `avoid`).
2. Separately, run every `profile.customRules` entry as a case-insensitive
   substring match against each ingredient's raw *and* normalized name.
   `action: "block"` behaves like severity `"avoid"`; `action: "warn"` behaves
   like `"caution"`.
3. Final `status` = worst of all candidates found (`avoid` > `caution` > `safe`).
4. `reasons` is built as human-readable lines, e.g. `"Contains egg (Egg — in
   your shield)"` / `"Matches your custom rule 'red 40'"`, in the same spirit
   as the reference app's "why" sheet copy.

`checkLabelText(text: string, profile: ShieldProfile): ShieldVerdict` applies
the same two matching passes (allergen map + custom rules) directly against
tokenized words/phrases in the pasted text rather than a structured ingredient
list; `recognizedCount`/`totalCount` are omitted (not meaningful for free text).

Both functions are pure and must not throw on malformed input (empty
ingredients array, empty/whitespace-only label text, a `ShieldProfile` missing
optional fields) — they return a `"safe"`-with-empty-matches verdict in those
cases rather than crashing, per the same defensive-by-default principle the
prior security audit called out for the reference app's `JSON.parse`/render
paths.

## Persistence

`src/store/storage.ts` gains, following the file's existing per-feature
load/save pattern exactly:

```ts
const K_SHIELD = "galley:shield:v1";
const DEFAULT_SHIELD_PROFILE: ShieldProfile = { avoid: [], severities: {}, customRules: [] };

export async function loadShieldProfile(): Promise<ShieldProfile> {
  const raw = await Storage.getItem(K_SHIELD);
  if (!raw) return DEFAULT_SHIELD_PROFILE;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return DEFAULT_SHIELD_PROFILE;
    return { ...DEFAULT_SHIELD_PROFILE, ...parsed };
  } catch {
    return DEFAULT_SHIELD_PROFILE; // corrupt/incompatible data never blocks app boot
  }
}
export async function saveShieldProfile(profile: ShieldProfile): Promise<void> {
  await Storage.setItem(K_SHIELD, JSON.stringify(profile));
}
```

Note: this is a new function, scoped to Shield only — the existing
`loadPantry`/`loadPrices`/etc. in the same file currently do an unguarded
`JSON.parse` with no try/catch. That's a pre-existing pattern outside this
round's scope; not touching it here, but flagging it as a good candidate for a
small standalone follow-up (same defensive-parsing lesson the reference app's
audit already documents).

## Provider

`src/components/shield-provider.tsx`, matching `pantry-provider.tsx`'s shape
exactly (load-on-mount, `React.use` context, optimistic local state + fire-and-forget
persist):

```ts
interface Ctx {
  profile: ShieldProfile;
  ready: boolean;
  toggleAvoid: (id: AllergenId) => void;
  setSeverity: (id: AllergenId, severity: Severity | undefined) => void; // undefined = clear override
  addCustomRule: (rule: CustomRule) => void;
  removeCustomRule: (index: number) => void;
  verdict: (recipe: Recipe) => ShieldVerdict; // memoized per (recipe.id, profile)
}
```

Wired into `app/_layout.tsx` as a fourth provider alongside `RecipesProvider`,
`PantryProvider`, `ShoppingProvider` (nesting order doesn't matter functionally
since none of the four read from each other's context, but for consistency it
goes innermost, right before `ShoppingProvider`'s children).

## UI

- **Shield settings screen** — `app/(pantry)/shield.tsx`, a modal/sheet route
  reached via a header button on the Pantry tab (`app/(pantry)/_layout.tsx` /
  `index.tsx`), presented the same way `app/(pantry)/scan.tsx` already is.
  Avoid-list toggles grouped by the 9 seed allergens, a severity picker per
  active one, and a custom-rules list with add/remove (term + warn/block
  choice).
- **Label Checker screen** — `app/(pantry)/label-check.tsx`, same
  presentation pattern. A multiline text input + a "Check" action that runs
  `checkLabelText` and renders the verdict.
- **Cook integration** — wherever `app/(cook)/index.tsx` currently renders a
  recipe card/detail, add a small status badge (safe/caution/avoid, three
  fixed visual states) driven by `useShield().verdict(recipe)`, and a tap
  target that opens a "why" sheet listing `verdict.reasons` (falls back to "No
  conflicts found with your shield" when `reasons` is empty).
- **Suggestion filtering** — in the Cook screen/provider layer (not inside
  `matcher.ts`), after `matchRecipes(...)` returns its ranked results, filter
  out any `MatchResult` whose `verdict(recipe).status === "avoid"` before
  passing the list to `pickOne`/`makeableNow`/the rendered list. `caution`
  results stay in, badged. This keeps `matcher.ts` a single-purpose, untouched,
  already-tested module — Shield composes on top of it rather than reaching in.

## Testing

New assertions appended to `test/engine.test.ts` (same `ok(name, cond)` style
already used throughout that file, no new test framework):

- Severity resolution: an allergen in `avoid` with no explicit severity
  defaults to `"avoid"`; explicit `"caution"` override is respected.
- A recipe containing a mapped avoided-allergen ingredient → `status === "avoid"`,
  excluded when filtering a `matchRecipes(...)` result set.
- A recipe containing only a `"caution"`-severity match → `status === "caution"`,
  present but flagged, not excluded.
- Custom `block` rule matches an ingredient substring (case-insensitive) →
  `"avoid"`; custom `warn` rule → `"caution"`.
- Empty avoid-list + no custom rules → every recipe is `"safe"`.
- A recipe with an entirely unmapped ingredient set doesn't throw and reports
  `recognizedCount === 0` rather than crashing or silently claiming full coverage.
- `checkLabelText` on empty/whitespace input returns a safe empty verdict, not
  an error.
- `loadShieldProfile()` on corrupt stored JSON returns the default profile
  instead of throwing (mirrors the reference app's `loadState()` fix).

Before this round is considered done: re-run `npx tsc --noEmit`, `npx
expo-doctor`, the full engine suite, and update `VERIFIED.txt` with the new
numbers — same verification bar the project already holds itself to.

## Open questions

None outstanding — the two ambiguous points identified during design (the
exact original allergen taxonomy, and unmapped-ingredient handling) are
resolved above under "Non-goals" and "Ingredient → allergen mapping"
respectively, as explicit decisions rather than deferred TODOs.
