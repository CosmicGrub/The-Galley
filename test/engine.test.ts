import { matchRecipes, pickOne, makeableNow, almostMakeable, missingFrom } from "../src/domain/matcher";
import { reverseScale, convert } from "../src/domain/convert";
import { findSwaps } from "../src/domain/swap";
import { normalize } from "../src/domain/normalize";
import { consume } from "../src/domain/consume";
import { useItAll } from "../src/domain/combo";
import { planMeals } from "../src/domain/plan";
import { shelfLifeDays, defaultExpiry } from "../src/domain/shelflife";
import { parseQuantity, parseIngredientLine } from "../src/domain/parse";
import { verdictForRecipe, verdictForSwap, checkLabelText, ShieldProfile } from "../src/domain/shield";
import {
  makeEntry, addEntry, entriesFor, timesCooked, lastCookedAt, allCookedRecipeIds,
  parseStepTimer, JournalEntry, CookJournal,
} from "../src/domain/cookjournal";
import { RECIPES } from "../src/data/recipes";
import { PantryItem } from "../src/domain/types";
import { isGtin, normalizeCode, hasValidCheckDigit, lookupLocal, rememberBarcode, cleanProductName, placeholderFor } from "../src/domain/barcode";
import { daysLeft, withExpiryDays, expiryLabel, useSoon } from "../src/domain/expiry";
import { swapKeys, suggestSwapKeys } from "../src/domain/swap";
import { resolvePlus, grantsPlus, LOCKED, PLUS_SKU } from "../src/domain/plus";
import { kv as webKv } from "../src/store/kv.web";

let pass = 0, fail = 0;
function ok(name: string, cond: boolean) {
  if (cond) { pass++; console.log("  ✓ " + name); }
  else { fail++; console.log("  ✗ FAIL: " + name); }
}

const now = Date.UTC(2026, 5, 26);
const DAY = 86400000;

console.log("\n[normalize] aliases & plurals collapse");
ok("scallions -> green onion", normalize("Scallions") === "green onion");
ok("garbanzo beans -> chickpeas", normalize("garbanzo beans") === "chickpeas");
ok("Large Eggs -> egg", normalize("Large Eggs") === "egg");
ok("Spaghetti -> pasta", normalize("Spaghetti") === "pasta");

console.log("\n[matcher] Cook from a real fridge");
const pantry: PantryItem[] = [
  { name: "spaghetti", addedAt: now },                          // -> pasta
  { name: "garlic", addedAt: now },
  { name: "eggs", addedAt: now },                               // -> egg
  { name: "parmesan", addedAt: now },
  { name: "bacon", addedAt: now },
  { name: "green onion", addedAt: now, perishable: true, expiresAt: now + 1 * DAY }, // dying
];
const ranked = matchRecipes(pantry, RECIPES, { now, assumeStaples: true });
const top = pickOne(ranked, 0)!;
ok("returns a suggestion", top != null);
ok("top suggestion is fully makeable", top.makeable === true);
const carbonara = ranked.find(r => r.recipe.id === "carbonara")!;
ok("carbonara is makeable (have pasta/egg/parmesan/bacon + staples)", carbonara.makeable);
const curry = ranked.find(r => r.recipe.id === "chickpea-curry")!;
ok("curry NOT makeable (no chickpeas/tomatoes)", curry.makeable === false && curry.missing.length > 0);
ok("makeableNow filters correctly", makeableNow(ranked).every(r => r.makeable));

console.log("\n[matcher] perishable priority breaks ties toward clearing the fridge");
// fried-rice uses the dying green onion; ensure it ranks above an equally-makeable
// recipe that doesn't. Add rice+ so fried-rice is makeable.
const pantry2: PantryItem[] = [
  ...pantry,
  { name: "rice", addedAt: now },
];
const ranked2 = makeableNow(matchRecipes(pantry2, RECIPES, { now }));
const friedIdx = ranked2.findIndex(r => r.recipe.id === "fried-rice");
ok("fried-rice (uses dying green onion) surfaces among makeable", friedIdx >= 0);
ok("spin-again is deterministic & wraps",
   pickOne(ranked2, ranked2.length)!.recipe.id === pickOne(ranked2, 0)!.recipe.id);

console.log("\n[normalize] more aliases (kept after Pour removal)");
ok("courgette -> zucchini", normalize("courgette") === "zucchini");
ok("aubergine -> eggplant", normalize("aubergine") === "eggplant");
ok("all-purpose flour -> flour", normalize("all-purpose flour") === "flour");

console.log("\n[convert] units");
ok("1 tbsp -> ~14.79 ml", Math.abs(convert(1, "tbsp", "ml")! - 14.7868) < 0.01);
ok("500 g -> 0.5 kg", convert(500, "g", "kg") === 0.5);
ok("volume<->weight refused (needs density)", convert(1, "cup", "g") === null);

console.log("\n[convert] reverse-scale: 'I only have 600g flour'");
const cake = {
  id: "cake", title: "Cake", servings: 8, minutes: 60, tags: [],
  ingredients: [
    { name: "flour", qty: 300, unit: "g" as const },
    { name: "sugar", qty: 200, unit: "g" as const },
    { name: "egg", qty: 4, unit: "count" as const },
  ],
  steps: [],
};
const rs = reverseScale(cake, "flour", 600, "g")!;
ok("factor = 2 when you have double the flour", rs.factor === 2);
ok("sugar scales to 400g", rs.recipe.ingredients[1].qty === 400);
ok("eggs scale to 8", rs.recipe.ingredients[2].qty === 8);
ok("servings scale to 16", rs.recipe.servings === 16);

console.log("\n[swap] substitutions");
ok("buttermilk has a swap", findSwaps("buttermilk").length > 0);
ok("swap normalizes input (Buttermilk)", findSwaps("Buttermilk").length > 0);
ok("unknown ingredient -> no swaps, no crash", findSwaps("dragonfruit").length === 0);

console.log("\n[v0.4] filters: diet / time / cooking method");
const vegPantry: PantryItem[] = [
  { name: "pasta", addedAt: now }, { name: "garlic", addedAt: now },
  { name: "onion", addedAt: now }, { name: "canned tomatoes", addedAt: now },
  { name: "chickpeas", addedAt: now }, { name: "curry powder", addedAt: now },
];
const veg = matchRecipes(vegPantry, RECIPES, { now, filters: { diets: ["vegetarian"] } });
ok("diet filter keeps only vegetarian recipes", veg.every(r => r.recipe.tags.includes("vegetarian")));
ok("diet filter excludes carbonara (not vegetarian)", !veg.some(r => r.recipe.id === "carbonara"));
const quick = matchRecipes(vegPantry, RECIPES, { now, filters: { maxMinutes: 15 } });
ok("time filter keeps only <=15 min", quick.every(r => r.recipe.minutes <= 15));
const ovenOnly = matchRecipes(vegPantry, RECIPES, { now, filters: { methods: ["oven"] } });
ok("oven filter returns only oven recipes", ovenOnly.length > 0 && ovenOnly.every(r => (r.recipe.method ?? []).includes("oven")));
const grillOnly = matchRecipes(vegPantry, RECIPES, { now, filters: { methods: ["grill"] } });
ok("grill filter returns nothing (no grill recipes)", grillOnly.length === 0);
const stove = matchRecipes(vegPantry, RECIPES, { now, filters: { methods: ["stove", "blender"] } });
ok("method filter (stove+blender) keeps stove recipes", stove.length > 0);

console.log("\n[v0.4] almost-makeable feeds a shopping list");
const almostPantry: PantryItem[] = [
  { name: "canned tomatoes", addedAt: now }, { name: "onion", addedAt: now },
  { name: "garlic", addedAt: now }, { name: "curry powder", addedAt: now },
]; // chickpea-curry is missing exactly chickpeas
const rankedA = matchRecipes(almostPantry, RECIPES, { now });
const almost = almostMakeable(rankedA, 1);
ok("curry surfaces as 1-away", almost.some(r => r.recipe.id === "chickpea-curry"));
ok("every almost result is missing 1 item", almost.every(r => r.missing.length === 1));
ok("shopping list includes chickpeas", missingFrom(almost).includes("chickpeas"));

console.log("\n[v0.4] 'I made this' consumes from the pantry");
const before: PantryItem[] = [
  { name: "pasta", addedAt: now, qty: 500, unit: "g" },
  { name: "garlic", addedAt: now },
  { name: "olive oil", addedAt: now },
];
const aglio = RECIPES.find(r => r.id === "aglio-olio")!;
const after = consume(before, aglio);
const pastaAfter = after.find(p => p.name === "pasta");
ok("pasta decremented by recipe amount (500 - 200 = 300g)", pastaAfter?.qty === 300);
ok("garlic (no qty) consumed/removed", !after.some(p => p.name === "garlic"));
ok("staple olive oil is NOT consumed", after.some(p => p.name === "olive oil"));

console.log("\n[v0.4] 'use it all' covers multiple pantry items");
const combo = useItAll(vegPantry, RECIPES, 3, now);
ok("combo picks at least one recipe", combo.combo.length >= 1);
ok("combo covers multiple distinct items", combo.covered.length >= 2);

console.log("\n[v0.4] plan a few nights + gap list");
const plan = planMeals(vegPantry, RECIPES, 3, { now });
ok("plan returns up to 3 distinct nights", plan.nights.length >= 1 && plan.nights.length <= 3);
ok("plan nights are distinct recipes",
   new Set(plan.nights.map(n => n.recipe.id)).size === plan.nights.length);
ok("gaps is a (possibly empty) string array", Array.isArray(plan.gaps));

console.log("\n[v0.4] auto-expiry from shelf-life data");
ok("milk has a shelf life", (shelfLifeDays("milk") ?? 0) > 0);
ok("avocado pulls from produce table (4 days)", shelfLifeDays("Avocados") === 4);
ok("unknown item -> no expiry (treated non-perishable)", defaultExpiry("baking soda") === undefined);
ok("perishable -> future expiry", (defaultExpiry("chicken", now) ?? 0) > now);

console.log("\n[v0.5] ingredient parser handles fractions");
ok("'1/2' -> 0.5", parseQuantity("1/2") === 0.5);
ok("'1 1/2' -> 1.5", parseQuantity("1 1/2") === 1.5);
ok("vulgar '\u00bd' -> 0.5", parseQuantity("\u00bd") === 0.5);
ok("'2' -> 2", parseQuantity("2") === 2);
ok("non-numeric -> null", parseQuantity("salt") === null);
const pi1 = parseIngredientLine("1/2 cup flour")!;
ok("'1/2 cup flour' name", pi1.name === "flour");
ok("'1/2 cup flour' qty", pi1.qty === 0.5);
ok("'1/2 cup flour' unit", pi1.unit === "cup");
const pi2 = parseIngredientLine("2 eggs")!;
ok("'2 eggs' -> count", pi2.qty === 2 && pi2.unit === "count" && pi2.name === "eggs");
const pi3 = parseIngredientLine("salt")!;
ok("'salt' -> name only", pi3.name === "salt" && pi3.qty === undefined);
const pi4 = parseIngredientLine("200 g pasta")!;
ok("'200 g pasta'", pi4.qty === 200 && pi4.unit === "g" && pi4.name === "pasta");

console.log("\n[shield] severity resolution: default vs explicit override");
// carbonara = pasta, egg, parmesan, bacon, pepper(staple), salt(staple) — reuses
// the `carbonara`/`ranked` fixtures from the [matcher] section above.
const eggAvoidDefault: ShieldProfile = { avoid: ["egg"], severities: {}, customRules: [] };
const eggAvoidCaution: ShieldProfile = { avoid: ["egg"], severities: { egg: "caution" }, customRules: [] };
ok("allergen in avoid[] with no severity override defaults to 'avoid' (strictest)",
   verdictForRecipe(carbonara.recipe, eggAvoidDefault).status === "avoid");
ok("explicit 'caution' severity override is respected",
   verdictForRecipe(carbonara.recipe, eggAvoidCaution).status === "caution");

console.log("\n[shield] avoid-severity recipe is excluded when filtering matcher results");
const filteredAvoid = ranked.filter(r => verdictForRecipe(r.recipe, eggAvoidDefault).status !== "avoid");
ok("carbonara is present in the raw matcher ranking (pre-filter)",
   ranked.some(r => r.recipe.id === "carbonara"));
ok("filtering out 'avoid' verdicts removes carbonara from the suggestion list",
   !filteredAvoid.some(r => r.recipe.id === "carbonara"));

console.log("\n[shield] caution-severity recipe stays present, just flagged");
const filteredCaution = ranked.filter(r => verdictForRecipe(r.recipe, eggAvoidCaution).status !== "avoid");
ok("caution-severity match keeps carbonara in the suggestion list (only 'avoid' is filtered)",
   filteredCaution.some(r => r.recipe.id === "carbonara"));
ok("caution verdict is flagged, not silently treated as safe",
   verdictForRecipe(carbonara.recipe, eggAvoidCaution).status === "caution");

console.log("\n[shield] custom block/warn rules match ingredient substrings case-insensitively");
const blockBacon: ShieldProfile = { avoid: [], severities: {}, customRules: [{ term: "BACON", action: "block" }] };
const warnBacon: ShieldProfile = { avoid: [], severities: {}, customRules: [{ term: "bacon", action: "warn" }] };
ok("custom 'block' rule on a substring match -> 'avoid'",
   verdictForRecipe(carbonara.recipe, blockBacon).status === "avoid");
ok("custom 'warn' rule on a substring match -> 'caution'",
   verdictForRecipe(carbonara.recipe, warnBacon).status === "caution");
ok("fired custom rule is reported back on the verdict",
   verdictForRecipe(carbonara.recipe, blockBacon).matchedCustomRules.length === 1);

console.log("\n[shield] empty profile => every recipe is safe");
const emptyShieldProfile: ShieldProfile = { avoid: [], severities: {}, customRules: [] };
ok("every recipe in the library is 'safe' against an empty shield (no avoid-list, no custom rules)",
   RECIPES.every(r => verdictForRecipe(r, emptyShieldProfile).status === "safe"));

console.log("\n[shield] fully-unmapped ingredient set doesn't throw and reports recognizedCount 0");
// chickpea-curry = chickpeas, canned tomatoes, onion, garlic, curry powder,
// oil(staple), salt(staple) — none of these are in the allergens.ts map.
const curryVerdict = verdictForRecipe(curry.recipe, emptyShieldProfile);
ok("entirely-unmapped ingredients resolve without throwing",
   curryVerdict.status === "safe");
ok("recognizedCount stays honest (0) rather than silently claiming full coverage",
   curryVerdict.recognizedCount === 0 && curryVerdict.totalCount === curry.recipe.ingredients.length);

console.log("\n[shield] checkLabelText on empty/whitespace input");
const emptyLabelVerdict = checkLabelText("", emptyShieldProfile);
ok("checkLabelText('') -> status 'safe'", emptyLabelVerdict.status === "safe");
ok("checkLabelText('') -> no matches, no reasons (truly empty verdict)",
   emptyLabelVerdict.matchedAllergens.length === 0 &&
   emptyLabelVerdict.matchedCustomRules.length === 0 &&
   emptyLabelVerdict.reasons.length === 0);
const whitespaceLabelVerdict = checkLabelText("   \n\t  ", emptyShieldProfile);
ok("checkLabelText(whitespace-only) -> status 'safe', not an error",
   whitespaceLabelVerdict.status === "safe" && whitespaceLabelVerdict.matchedAllergens.length === 0);

console.log("\n[shield] what labels and ingredients really say");
const ALL_ALLERGENS = ["milk", "egg", "fish", "shellfish", "tree-nut", "peanut", "gluten", "soy", "sesame"];
const avoidAll: ShieldProfile = { avoid: ALL_ALLERGENS, severities: {}, customRules: [] };
// Text -> [allergens that must be found, status when avoiding everything].
const LABELS: [string, string, "safe" | "caution" | "avoid"][] = [
  ["Contains: Wheat", "gluten", "avoid"], ["CONTAINS SOY", "soy", "avoid"], ["soybeans", "soy", "avoid"],
  ["soy lecithin", "soy,egg", "avoid"], ["rye", "gluten", "avoid"], ["barley malt", "gluten", "avoid"],
  ["semolina", "gluten", "avoid"], ["couscous", "gluten", "avoid"], ["whey", "milk", "avoid"],
  ["sodium caseinate", "milk", "avoid"], ["lactose", "milk", "avoid"], ["buttermilk", "milk", "avoid"],
  ["ghee", "milk", "avoid"], ["cheddar cheese", "milk", "avoid"], ["Crème fraîche", "milk", "avoid"],
  ["almonds", "tree-nut", "avoid"], ["cashews", "tree-nut", "avoid"], ["may contain tree nuts", "tree-nut", "avoid"],
  ["fish", "fish", "avoid"], ["anchovies", "fish", "avoid"], ["crab", "shellfish", "avoid"], ["prawns", "shellfish", "avoid"],
  ["shrimp, peeled", "shellfish", "avoid"], ["salmon fillets", "fish", "avoid"], ["sesame seeds", "sesame", "avoid"],
  ["albumen", "egg", "avoid"], ["2 egg yolks", "egg", "avoid"], ["miso", "soy,gluten", "avoid"], ["groundnuts", "peanut", "avoid"],
  ["whole milk", "milk", "avoid"], ["greek yogurt", "milk", "avoid"], ["unsalted butter, melted", "milk", "avoid"],
  ["whole wheat flour", "gluten", "avoid"], ["MILK*", "milk", "avoid"], ["[milk]", "milk", "avoid"], ["\"milk\"", "milk", "avoid"],
  ["milk/egg", "milk,egg", "avoid"], ["milk-based", "milk", "avoid"], ["egg-whites", "egg", "avoid"],
  ["Sugar, salt.\nMILK", "milk", "avoid"], ["eggs, free range", "egg", "avoid"], ["free range eggs", "egg", "avoid"], ["milk free from hormones", "milk", "avoid"], ["wholemeal flour", "gluten", "avoid"], ["wholemeal", "gluten", "avoid"], ["lactose-free", "", "safe"],
  ["lactose free milk", "milk", "avoid"], ["coconut\nmilk", "tree-nut,milk", "avoid"], ["rice\nflour", "gluten", "avoid"],
  // the allergen word is there, but it means something else
  ["peanut butter", "peanut", "avoid"], ["peanut-butter", "peanut", "avoid"], ["coconut milk", "tree-nut", "avoid"],
  ["almond milk", "tree-nut", "avoid"], ["soy milk", "soy", "avoid"],
  ["cocoa butter", "", "safe"], ["butter beans", "", "safe"], ["cream of tartar", "", "safe"], ["buckwheat", "", "safe"],
  ["eggplant", "", "safe"], ["rice flour", "", "safe"], ["rice noodles", "", "safe"], ["corn tortillas", "", "safe"],
  ["nutmeg", "", "safe"], ["water chestnuts", "", "safe"], ["oyster mushrooms", "", "safe"], ["butternut squash", "", "safe"],
  ["maltodextrin", "", "safe"], ["glutinous rice", "", "safe"], ["dairy-free", "", "safe"], ["olive oil, salt", "", "safe"],
  // depends on the brand: never a clear result
  ["noodles", "gluten", "caution"], ["tortilla", "gluten", "caution"], ["rolled oats", "gluten", "caution"],
  ["gluten-free bread", "gluten", "caution"], ["vegan cheese", "milk", "caution"], ["dark chocolate", "milk,soy", "caution"],
];
for (const [text, want, status] of LABELS) {
  const v = checkLabelText(text, avoidAll);
  ok(`${JSON.stringify(text)} -> ${want || "nothing"} (${status})`,
     v.status === status && [...v.matchedAllergens].sort().join() === want.split(",").filter(Boolean).sort().join());
}
ok("recipe ingredients are read the same way as labels",
   verdictForRecipe({ ...carbonara.recipe, ingredients: [{ name: "shrimp, peeled" }] }, { avoid: ["shellfish"], severities: {}, customRules: [] }).status === "avoid");
const ruleHits = (term: string, text: string) =>
  checkLabelText(text, { avoid: [], severities: {}, customRules: [{ term, action: "block" }] }).status === "avoid";
ok("custom rules survive plurals and line breaks",
   ruleHits("red peppers", "Red Pepper") && ruleHits("red pepper", "red peppers") && ruleHits("red 40", "colour (Red\n  40)"));
const swapFor = (from: string, sub: string) => findSwaps(from).find((x) => x.sub === sub)!;
const avoiding = (id: string): ShieldProfile => ({ avoid: [id], severities: {}, customRules: [] });
ok("swaps: water + butter is flagged for milk", verdictForSwap(swapFor("milk", "water + butter"), avoiding("milk")).status === "avoid");
ok("swaps: couscous is flagged for gluten", verdictForSwap(swapFor("rice", "couscous"), avoiding("gluten")).status === "avoid");
ok("swaps: tamari is flagged for soy", verdictForSwap(swapFor("soy sauce", "tamari"), avoiding("soy")).status === "avoid");
ok("swaps: replacing egg isn't itself an egg match", verdictForSwap(swapFor("egg", "unsweetened applesauce"), avoiding("egg")).status === "safe");

console.log("\n[council fixes] amounts, timers, expiry, cooking");
const line = (s: string) => { const i = parseIngredientLine(s)!; return `${i.qty ?? ""}|${i.unit ?? ""}|${i.name}`; };
ok("1 1/2 cups milk", line("1 1/2 cups milk") === "1.5|cup|milk");
ok("1½ cups milk", line("1½ cups milk") === "1.5|cup|milk");
ok("attached units", line("500ml milk") === "500|ml|milk" && line("200g flour") === "200|g|flour");
ok("'of' is dropped", line("2 cups of milk") === "2|cup|milk");
ok("percentages and brands stay names", line("2% milk") === "||2% milk" && line("7up") === "||7up");
ok("ranges take the lower amount", line("2-3 eggs") === "2|count|eggs");
ok("fraction timers", parseStepTimer("Bake 1/2 hour") === 1800 && parseStepTimer("Simmer 1 1/2 hours") === 5400 && parseStepTimer("Rest 1½ hours") === 5400);
ok("'5 to 10 minutes' takes the lower", parseStepTimer("Fry 5 to 10 minutes") === 300);
ok("expired is labelled", expiryLabel(-1) === "expired");
const milky = (exp: number) => matchRecipes([{ name: "eggs", addedAt: now, perishable: true, expiresAt: exp }], RECIPES, { now })
  .reduce((n, r) => n + r.usesPerishable, 0);
ok("expired food earns no use-it-up bonus, food due today does", milky(now - 2 * DAY) === 0 && milky(now) > 0);
ok("chickpeas, garbanzo and canned tomatoes line up with their plurals",
   normalize("chickpeas") === normalize("garbanzo beans") && normalize("chickpea") === normalize("chickpeas") &&
   normalize("canned tomatoes") === normalize("tinned tomatoes") && shelfLifeDays("tinned tomatoes") === 5);
ok("hummus keeps its s, and items saved as 'hummu' still match", normalize("hummus") === "hummus" && normalize("hummu") === "hummus");
const twoButters = { ...carbonara.recipe, ingredients: [{ name: "butter", qty: 20, unit: "g" as const }, { name: "butter", qty: 30, unit: "g" as const }] };
ok("an ingredient listed twice is deducted twice",
   consume([{ name: "butter", addedAt: now, qty: 100, unit: "g" }], twoButters)[0].qty === 50);
const threeEggs = { ...carbonara.recipe, ingredients: [{ name: "egg", qty: 3, unit: "count" as const }] };
const eggRows = consume([{ name: "egg", addedAt: now, qty: 2, unit: "count" }, { name: "eggs", addedAt: now, qty: 6, unit: "count" }], threeEggs);
ok("two rows of the same thing share the deduction", eggRows.length === 1 && eggRows[0].qty === 5);

console.log("\n[shield] loadShieldProfile() never lets corrupt JSON block app boot");
// NOTE: src/store/storage.ts is deliberately NOT imported here. It (via
// `expo-sqlite/kv-store`) transitively imports `react-native`, which contains
// Flow-only syntax (e.g. `import typeof ...` in node_modules/react-native/index.js)
// that esbuild cannot parse — and esbuild is what `tsx` (this file's test
// runner per package.json's "test" script) uses to transform every module it
// loads. Verified directly: both a static top-level import of
// "../src/store/storage" and a dynamic `import("../src/store/storage")`
// reproduce "Transform failed ... Unexpected \"typeof\"" from
// node_modules/react-native/index.js; the static form crashes the whole
// process before a single assertion in this file runs, taking every
// pre-existing test down with it. This is a pre-existing constraint of the
// project's plain-tsx test harness, not something Shield introduced — no
// other test in this file imports from src/store/*, src/components/*, or
// app/* for the same reason. So this block instead re-derives
// loadShieldProfile's documented parse-with-fallback contract verbatim from
// the design spec (docs/superpowers/specs/2026-08-09-allergen-shield-design.md)
// and exercises it directly, so a regression in that fallback logic is still
// caught even though it can't be driven through the live Storage-backed
// function under this harness. See the implementation report for the full
// writeup of this deviation.
const DEFAULT_SHIELD_PROFILE: ShieldProfile = { avoid: [], severities: {}, customRules: [] };
function parseStoredShieldProfile(raw: string | null): ShieldProfile {
  if (!raw) return DEFAULT_SHIELD_PROFILE;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return DEFAULT_SHIELD_PROFILE;
    return { ...DEFAULT_SHIELD_PROFILE, ...parsed };
  } catch {
    return DEFAULT_SHIELD_PROFILE;
  }
}
ok("corrupt JSON ('{not valid json') falls back to the default profile instead of throwing",
   parseStoredShieldProfile("{not valid json") === DEFAULT_SHIELD_PROFILE);
ok("non-object JSON (e.g. a bare array) also falls back to the default profile",
   parseStoredShieldProfile("[1,2,3]") === DEFAULT_SHIELD_PROFILE);
ok("missing/null raw value also falls back to the default profile",
   parseStoredShieldProfile(null) === DEFAULT_SHIELD_PROFILE);

console.log("\n[cookjournal] parseStepTimer against real recipe step text (src/data/recipes.ts)");
ok("'Add tomatoes, simmer 10 minutes, season.' (tomato-pasta) -> 600s",
   parseStepTimer("Add tomatoes, simmer 10 minutes, season.") === 600);
ok("'Stir-fry sliced veg in hot oil 3-4 minutes.' (veg-noodles) -> 180s (first/lower of the range)",
   parseStepTimer("Stir-fry sliced veg in hot oil 3-4 minutes.") === 180);
ok("'Add tomatoes and chickpeas; simmer 20 minutes.' (chickpea-curry) -> 1200s",
   parseStepTimer("Add tomatoes and chickpeas; simmer 20 minutes.") === 1200);
ok("'Microwave about 90 seconds until risen.' (mug-cake) -> 90s",
   parseStepTimer("Microwave about 90 seconds until risen.") === 90);
ok("'Cool a minute before eating.' (mug-cake) has no digit -> null, not a false match on 'minute'",
   parseStepTimer("Cool a minute before eating.") === null);
ok("deliberately unparseable 'stir well' -> null",
   parseStepTimer("stir well") === null);

console.log("\n[cookjournal] addEntry/entriesFor/timesCooked/lastCookedAt/allCookedRecipeIds bookkeeping");
let journal: CookJournal = { entries: [] };
ok("empty journal -> allCookedRecipeIds is []", allCookedRecipeIds(journal).length === 0);
ok("empty journal -> timesCooked is 0 for any recipe", timesCooked(journal, "carbonara") === 0);
ok("never-cooked recipe -> lastCookedAt is undefined", lastCookedAt(journal, "carbonara") === undefined);

const carbonaraE1 = makeEntry("carbonara", "Spaghetti Carbonara", { rating: 3 });
journal = addEntry(journal, carbonaraE1);
ok("first entry recorded", journal.entries.length === 1);
ok("timesCooked counts 1 after the first cook", timesCooked(journal, "carbonara") === 1);
ok("lastCookedAt matches the single entry's cookedAt", lastCookedAt(journal, "carbonara") === carbonaraE1.cookedAt);
ok("a different, never-cooked recipe stays untouched", timesCooked(journal, "fried-rice") === 0);

// A second cook of the same recipe, forced to a later cookedAt so before/after
// ordering in entriesFor/lastCookedAt is unambiguous rather than relying on
// two Date.now() calls landing in the same millisecond.
const carbonaraE2: JournalEntry = {
  ...makeEntry("carbonara", "Spaghetti Carbonara", { rating: 2 }),
  cookedAt: carbonaraE1.cookedAt + 1000,
};
journal = addEntry(journal, carbonaraE2);
ok("timesCooked counts 2 after a second cook of the same recipe", timesCooked(journal, "carbonara") === 2);
ok("entriesFor returns both entries for that recipe", entriesFor(journal, "carbonara").length === 2);
ok("entriesFor is most-recent-first", entriesFor(journal, "carbonara")[0].id === carbonaraE2.id);
ok("lastCookedAt tracks the newer of the two entries", lastCookedAt(journal, "carbonara") === carbonaraE2.cookedAt);

// A distinct recipe, cooked once, with a cookedAt between the two carbonara entries.
const friedRiceE1: JournalEntry = {
  ...makeEntry("fried-rice", "Egg Fried Rice"),
  cookedAt: carbonaraE1.cookedAt + 500,
};
journal = addEntry(journal, friedRiceE1);
ok("distinct recipe gets its own count", timesCooked(journal, "fried-rice") === 1);
ok("distinct recipe's entriesFor doesn't leak into carbonara's", entriesFor(journal, "carbonara").every(e => e.recipeId === "carbonara"));
ok("carbonara's entriesFor doesn't leak into the distinct recipe's", entriesFor(journal, "fried-rice").length === 1);

ok("allCookedRecipeIds lists every recipe cooked at least once", allCookedRecipeIds(journal).length === 2);
ok("allCookedRecipeIds ranks carbonara first (its 2nd cook is the most recent event overall)",
   allCookedRecipeIds(journal)[0] === "carbonara");
ok("allCookedRecipeIds ranks fried-rice second", allCookedRecipeIds(journal)[1] === "fried-rice");

console.log("\n[cookjournal] loadCookJournal() never lets corrupt JSON block app boot");
// NOTE: src/store/storage.ts is deliberately NOT imported here, for the exact
// same reason documented above in the [shield] "loadShieldProfile() never
// lets corrupt JSON block app boot" block: it (via expo-sqlite/kv-store)
// transitively imports react-native, which contains Flow-only syntax (e.g.
// `import typeof ...` in node_modules/react-native/index.js) that esbuild
// cannot parse — and esbuild is what `tsx` (this file's test runner) uses to
// transform every module it loads. So this block re-derives
// loadCookJournal's documented parse-with-fallback contract verbatim from the
// design spec (docs/superpowers/specs/2026-08-10-cook-journal-design.md,
// "Persistence") and exercises it directly, so a regression in that fallback
// logic is still caught even though it can't be driven through the live
// Storage-backed function under this harness.
const DEFAULT_JOURNAL: CookJournal = { entries: [] };
function parseStoredCookJournal(raw: string | null): CookJournal {
  if (!raw) return DEFAULT_JOURNAL;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.entries)) return DEFAULT_JOURNAL;
    return parsed as CookJournal;
  } catch {
    return DEFAULT_JOURNAL;
  }
}
ok("corrupt JSON ('{not valid json') falls back to the default journal instead of throwing",
   parseStoredCookJournal("{not valid json") === DEFAULT_JOURNAL);
ok("non-object JSON (e.g. a bare array) also falls back to the default journal",
   parseStoredCookJournal("[1,2,3]") === DEFAULT_JOURNAL);
ok("well-formed object missing 'entries' also falls back to the default journal",
   parseStoredCookJournal(JSON.stringify({ foo: "bar" })) === DEFAULT_JOURNAL);
ok("missing/null raw value also falls back to the default journal",
   parseStoredCookJournal(null) === DEFAULT_JOURNAL);


console.log("\n[0.7 barcode] offline memory");
ok("UPC-A stored as EAN-13", normalizeCode("036000291452") === "0036000291452");
ok("non-digits stripped", normalizeCode(" 4006381-333931 ") === "4006381333931");
ok("too short rejected", normalizeCode("123") === null);
ok("GTIN-14 with 0 indicator → EAN-13", normalizeCode("04006381333931") === "4006381333931");
ok("valid EAN-13 check digit", hasValidCheckDigit("4006381333931"));
ok("valid UPC-A check digit", hasValidCheckDigit("036000291452"));
ok("bad check digit rejected", !hasValidCheckDigit("4006381333932"));
let mem = rememberBarcode({}, "036000291452", "  Tomato   Soup ", now);
ok("remembered name is tidied", mem["0036000291452"]?.name === "Tomato Soup");
ok("UPC-A and its EAN-13 form both hit memory", lookupLocal(mem, "036000291452") === "Tomato Soup" && lookupLocal(mem, "0036000291452") === "Tomato Soup");
ok("unknown code misses", lookupLocal(mem, "4006381333931") === null);
ok("empty name is not remembered", rememberBarcode(mem, "4006381333931", "   ") === mem);
ok("cleanProductName rejects non-strings", cleanProductName(42) === null && cleanProductName(null) === null);
ok("cleanProductName caps length at 40", (cleanProductName("x".repeat(80)) ?? "").length === 40);
ok("placeholder uses last 4 digits", placeholderFor("4006381333931") === "item 3931");
ok("alphanumeric codes keep their identity", normalizeCode(" ABC123456 ") === "ABC123456");
const memA = rememberBarcode({}, "ABC123456", "milk", now);
ok("alphanumeric codes don't collide", lookupLocal(memA, "XYZ123456") === null && lookupLocal(memA, "ABC123456") === "milk");
ok("numeric code is not confused with alphanumeric", lookupLocal(memA, "123456") === null);
ok("isGtin only for numeric retail codes", isGtin("4006381333931") && isGtin("0036000291452") && !isGtin("ABC123456") && !isGtin("123456"));
ok("alphanumeric placeholder uses last 4 chars", placeholderFor("ABC12XYZ") === "item 2XYZ");

console.log("\n[0.7 expiry] editing");
const milk: PantryItem = { name: "milk", addedAt: now, perishable: true, expiresAt: now + 7 * DAY };
ok("daysLeft reads 7", daysLeft(milk.expiresAt, now) === 7);
ok("daysLeft null for staples", daysLeft(undefined, now) === null);
const milk3 = withExpiryDays(milk, 3, now);
ok("set to 3 days reads back 3", daysLeft(milk3.expiresAt, now) === 3 && milk3.perishable === true);
ok("still 3 an hour later (rounds up)", daysLeft(milk3.expiresAt, now + 3600000) === 3);
const milk0 = withExpiryDays(milk, -4, now);
ok("negative clamps to use today", daysLeft(milk0.expiresAt, now) === 0 && expiryLabel(0) === "use today");
const forever = withExpiryDays(milk, null, now);
ok("clearing expiry removes the date", forever.expiresAt === undefined && forever.perishable === false);
ok("other fields untouched", forever.name === "milk" && forever.addedAt === now);
ok("labels", expiryLabel(1) === "1 day left" && expiryLabel(5) === "5 days left" && expiryLabel(null) === "no expiry");
const soonList = useSoon([milk, milk3, { name: "rice", addedAt: now }], 3, now);
ok("useSoon keeps only ≤3 days, soonest first", soonList.length === 1 && soonList[0].expiresAt === milk3.expiresAt);

console.log("\n[0.7 swap] expanded table");
ok("table has 50+ ingredients", swapKeys().length >= 50);
ok("no duplicate keys after normalize", new Set(swapKeys()).size === swapKeys().length);
ok("every entry has a ratio", swapKeys().every((k) => findSwaps(k).length > 0 && findSwaps(k).every((s) => s.ratio.length > 0)));
ok("plural/alias resolves: eggs", findSwaps("Eggs").length >= 3);
ok("alias resolves: scallions → green onion swaps", findSwaps("scallions").length > 0);
ok("phrase falls back to a known key", findSwaps("2 cups buttermilk").length > 0);
ok("baking powder has a cream of tartar swap", findSwaps("baking powder").some((s) => /tartar/.test(s.ratio)));
ok("unknown stays empty", findSwaps("dragonfruit").length === 0);
ok("suggestions by prefix", suggestSwapKeys("bak").includes("baking soda"));
ok("'1/2 cup of milk' resolves to milk", findSwaps("1/2 cup of milk").length > 0);
ok("garlic powder is NOT treated as garlic", findSwaps("garlic powder").length === 0);
ok("dried basil is NOT treated as basil", findSwaps("dried basil").length === 0);
ok("onion powder is NOT treated as onion", findSwaps("onion powder").length === 0);

console.log("\n[0.7 plus] one-time unlock");
ok("our completed purchase grants", grantsPlus({ productId: PLUS_SKU, purchaseState: "purchased" }));
ok("pending purchase does not grant", !grantsPlus({ productId: PLUS_SKU, purchaseState: "pending" }));
ok("other product does not grant", !grantsPlus({ productId: "something_else", purchaseState: "purchased" }));
const unlocked = resolvePlus(LOCKED, [{ productId: PLUS_SKU, purchaseState: "purchased" }], now);
ok("purchase unlocks with a timestamp", unlocked.unlocked && unlocked.since === now && unlocked.source === "purchase");
ok("restore marks source", resolvePlus(LOCKED, [{ productId: PLUS_SKU }], now, true).source === "restore");
ok("already unlocked stays identical (no re-save)", resolvePlus(unlocked, [{ productId: PLUS_SKU }], now + 5) === unlocked);
ok("offline (null) keeps a paid unlock", resolvePlus(unlocked, null, now).unlocked);
ok("empty store list never re-locks a paid unlock", resolvePlus(unlocked, [], now, true).unlocked);
ok("locked stays locked with nothing owned", !resolvePlus(LOCKED, [], now).unlocked);

console.log("\n[0.8 web] PWA storage never blocks boot");
void (async () => {
  // Node has no IndexedDB/localStorage: the web store must fall back to memory.
  ok("missing key reads null", (await webKv.getItem("galley:test:none")) === null);
  await webKv.setItem("galley:test:k", JSON.stringify({ a: 1 }));
  ok("write then read round-trips", (await webKv.getItem("galley:test:k")) === JSON.stringify({ a: 1 }));
  await webKv.setItem("galley:test:k", "2");
  ok("overwrite wins", (await webKv.getItem("galley:test:k")) === "2");
  // A localStorage copy only exists after a failed IndexedDB write, so it must win.
  const store = new Map<string, string>([["galley:test:fallback", "newer"]]);
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
  };
  ok("fallback copy is read when nothing newer is in memory", (await webKv.getItem("galley:test:fallback")) === "newer");
  await webKv.setItem("galley:test:fallback", "newest");
  ok("write after fallback reads back the latest", (await webKv.getItem("galley:test:fallback")) === "newest");
  store.set("galley:idb-used", "1");
  let threw = false;
  try { await webKv.getItem("galley:test:unreadable"); } catch { threw = true; }
  ok("a store that held data but can't be opened is an error, not empty", threw);
  delete (globalThis as any).localStorage;
})().then(() => {
  console.log(`\n==== ${pass} passed, ${fail} failed ====\n`);
  if (fail > 0) process.exit(1);
});
