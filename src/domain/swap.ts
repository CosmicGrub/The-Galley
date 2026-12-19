import { Substitution } from "./types";
import { normalize } from "./normalize";
import { parseIngredientLine } from "./parse";

// Curated substitution table — the product's moat. Ratios are the widely used
// kitchen-reference conversions; notes say where a swap changes the result.
// Keys are run through normalize() at load, so plurals/aliases resolve.
const TABLE: Record<string, Substitution[]> = {
  // ---- dairy ----
  "buttermilk": [
    { sub: "milk + acid", ratio: "1 cup buttermilk = 1 cup milk + 1 tbsp lemon juice or white vinegar", note: "Let sit 5–10 min until slightly thickened." },
    { sub: "plain yogurt", ratio: "1 cup buttermilk = 3/4 cup yogurt + 1/4 cup milk" },
    { sub: "sour cream", ratio: "1 cup buttermilk = 3/4 cup sour cream + 1/4 cup milk" },
  ],
  "milk": [
    { sub: "water + butter", ratio: "1 cup milk = 1 cup water + 1 1/2 tsp butter", note: "For baking; less rich." },
    { sub: "evaporated milk", ratio: "1 cup milk = 1/2 cup evaporated milk + 1/2 cup water" },
    { sub: "unsweetened plant milk", ratio: "1:1 swap", note: "Oat and soy behave most like dairy in sauces." },
  ],
  "heavy cream": [
    { sub: "milk + butter", ratio: "1 cup cream = 3/4 cup milk + 1/4 cup melted butter", note: "Won't whip, but fine for sauces and baking." },
    { sub: "evaporated milk", ratio: "1:1 swap", note: "For soups and sauces; won't whip." },
    { sub: "full-fat coconut milk", ratio: "1:1 swap", note: "Dairy-free; adds coconut flavour." },
  ],
  "half and half": [
    { sub: "milk + cream", ratio: "1 cup = 1/2 cup whole milk + 1/2 cup heavy cream" },
    { sub: "milk + butter", ratio: "1 cup = 7/8 cup milk + 1 1/2 tbsp melted butter" },
  ],
  "sour cream": [
    { sub: "greek yogurt", ratio: "1:1 swap", note: "Nearly identical in dips and baking." },
    { sub: "cottage cheese", ratio: "1:1, blended smooth with a splash of lemon" },
  ],
  "yogurt": [
    { sub: "sour cream", ratio: "1:1 swap" },
    { sub: "buttermilk", ratio: "1:1 in baking", note: "Thinner; reduce other liquid slightly." },
  ],
  "cream cheese": [
    { sub: "mascarpone", ratio: "1:1 swap", note: "Richer, less tangy." },
    { sub: "strained greek yogurt", ratio: "1:1 swap", note: "Lighter; fine in dips, less stable in cheesecake." },
  ],
  "butter": [
    { sub: "neutral oil", ratio: "1 cup butter = 3/4 cup oil", note: "For baking; texture is denser and less flaky." },
    { sub: "coconut oil", ratio: "1:1 swap", note: "Solid at room temp, so it creams like butter." },
  ],
  "parmesan": [
    { sub: "pecorino romano", ratio: "1:1 swap", note: "Saltier; cut added salt." },
    { sub: "nutritional yeast", ratio: "1/4 cup parmesan = 2–3 tbsp nutritional yeast", note: "Dairy-free savoury hit." },
  ],
  "mascarpone": [
    { sub: "cream cheese + cream", ratio: "1 cup = 3/4 cup cream cheese + 1/4 cup heavy cream, beaten" },
  ],
  // ---- eggs ----
  "egg": [
    { sub: "flax egg", ratio: "1 egg = 1 tbsp ground flax + 3 tbsp water", note: "Rest 5 min. Best in baking, not custards." },
    { sub: "unsweetened applesauce", ratio: "1 egg = 1/4 cup applesauce", note: "Adds moisture; for cakes and muffins." },
    { sub: "mashed banana", ratio: "1 egg = 1/4 cup mashed ripe banana", note: "Tastes of banana; for quick breads." },
    { sub: "aquafaba", ratio: "1 egg = 3 tbsp chickpea can liquid", note: "Whips like egg white." },
  ],
  // ---- baking ----
  "baking powder": [
    { sub: "baking soda + cream of tartar", ratio: "1 tsp baking powder = 1/4 tsp baking soda + 1/2 tsp cream of tartar" },
    { sub: "baking soda + buttermilk", ratio: "1 tsp baking powder = 1/4 tsp baking soda + 1/2 cup buttermilk", note: "Cut other liquid by 1/2 cup." },
  ],
  "baking soda": [
    { sub: "baking powder", ratio: "1 tsp baking soda = 3 tsp baking powder", note: "Can taste slightly bitter; best in small amounts." },
  ],
  "self-rising flour": [
    { sub: "flour + baking powder + salt", ratio: "1 cup = 1 cup flour + 1 1/2 tsp baking powder + 1/4 tsp salt" },
  ],
  "cake flour": [
    { sub: "flour + cornstarch", ratio: "1 cup = 1 cup flour minus 2 tbsp, plus 2 tbsp cornstarch, sifted" },
  ],
  "cornstarch": [
    { sub: "flour", ratio: "1 tbsp cornstarch = 2 tbsp flour", note: "For thickening; cook a little longer." },
    { sub: "potato starch", ratio: "1:1 swap" },
    { sub: "arrowroot", ratio: "1:1 swap", note: "Clearer gloss; don't boil hard." },
  ],
  "flour": [
    { sub: "cornstarch (for thickening)", ratio: "2 tbsp flour = 1 tbsp cornstarch", note: "Thickening only, not baking." },
  ],
  "brown sugar": [
    { sub: "white sugar + molasses", ratio: "1 cup brown sugar = 1 cup white sugar + 1 tbsp molasses" },
    { sub: "white sugar", ratio: "1:1 swap", note: "Less moist and less caramel flavour." },
  ],
  "sugar": [
    { sub: "honey", ratio: "1 cup sugar = 3/4 cup honey", note: "Cut liquid by 3 tbsp; lower oven 25°F / 15°C." },
    { sub: "maple syrup", ratio: "1 cup sugar = 3/4 cup maple syrup", note: "Cut liquid by 3 tbsp." },
  ],
  "powdered sugar": [
    { sub: "blended sugar + cornstarch", ratio: "1 cup = 1 cup sugar + 1 tbsp cornstarch, blended fine" },
  ],
  "honey": [
    { sub: "maple syrup", ratio: "1:1 swap" },
    { sub: "sugar + water", ratio: "1 cup honey = 1 1/4 cups sugar + 1/4 cup water" },
  ],
  "molasses": [
    { sub: "dark brown sugar", ratio: "1 cup = 3/4 cup packed dark brown sugar + 1/4 cup water" },
  ],
  "vanilla extract": [
    { sub: "maple syrup", ratio: "1:1 swap", note: "Different but warm flavour." },
  ],
  "unsweetened chocolate": [
    { sub: "cocoa + fat", ratio: "1 oz = 3 tbsp cocoa powder + 1 tbsp butter or oil" },
  ],
  "breadcrumbs": [
    { sub: "crushed crackers", ratio: "1:1 swap" },
    { sub: "rolled oats", ratio: "1:1, pulsed", note: "For meatballs and binders." },
  ],
  // ---- acids & condiments ----
  "lemon": [
    { sub: "lime", ratio: "1:1 swap", note: "Slightly different but works in most dishes." },
    { sub: "vinegar", ratio: "1 tsp lemon juice = 1/2 tsp white vinegar", note: "For acidity only, not flavour." },
  ],
  "lime": [
    { sub: "lemon", ratio: "1:1 swap" },
  ],
  "white wine": [
    { sub: "stock + vinegar", ratio: "1 cup = 1 cup chicken or veg stock + 1 tbsp white wine vinegar" },
  ],
  "red wine": [
    { sub: "stock + red wine vinegar", ratio: "1 cup = 1 cup beef or veg stock + 1 tbsp red wine vinegar" },
  ],
  "rice vinegar": [
    { sub: "apple cider vinegar", ratio: "1:1 swap, plus a pinch of sugar" },
  ],
  "white vinegar": [
    { sub: "lemon juice", ratio: "1:1 swap for acidity" },
    { sub: "apple cider vinegar", ratio: "1:1 swap" },
  ],
  "soy sauce": [
    { sub: "tamari", ratio: "1:1 swap", note: "Usually gluten-free; check the label." },
    { sub: "coconut aminos", ratio: "1:1 swap", note: "Sweeter, lower salt; soy-free." },
  ],
  "fish sauce": [
    { sub: "soy sauce + lime", ratio: "1 tbsp = 1 tbsp soy sauce + a squeeze of lime" },
  ],
  "worcestershire sauce": [
    { sub: "soy sauce + vinegar + sugar", ratio: "1 tbsp = 2 tsp soy sauce + 1 tsp vinegar + pinch of sugar" },
  ],
  "mayonnaise": [
    { sub: "greek yogurt", ratio: "1:1 swap", note: "Tangier and lighter." },
  ],
  "ketchup": [
    { sub: "tomato paste + vinegar + sugar", ratio: "1 cup = 1/2 cup tomato paste + 1/4 cup water + 2 tbsp vinegar + 1 tbsp sugar" },
  ],
  "dijon mustard": [
    { sub: "dry mustard + water", ratio: "1 tbsp = 1 tsp dry mustard + 1 tbsp water (+ pinch sugar)" },
  ],
  // ---- aromatics & produce ----
  "garlic": [
    { sub: "garlic powder", ratio: "1 fresh clove = 1/8 tsp garlic powder" },
    { sub: "jarred minced garlic", ratio: "1 clove = 1/2 tsp" },
  ],
  "onion": [
    { sub: "onion powder", ratio: "1 medium onion = 1 tbsp onion powder" },
    { sub: "shallot", ratio: "1 small onion = 3 shallots", note: "Milder and sweeter." },
    { sub: "leek", ratio: "1:1 by volume", note: "Use the white and pale green parts." },
  ],
  "shallot": [
    { sub: "onion + garlic", ratio: "1 shallot = 1/4 small onion + pinch of minced garlic" },
  ],
  "green onion": [
    { sub: "chives", ratio: "1:1 swap", note: "Best raw as a garnish." },
    { sub: "shallot", ratio: "1:1 in cooked dishes" },
  ],
  "ginger": [
    { sub: "ground ginger", ratio: "1 tbsp fresh grated = 1/4 tsp ground" },
  ],
  "fresh herbs": [
    { sub: "dried herbs", ratio: "1 tbsp fresh = 1 tsp dried", note: "Add dried herbs earlier in cooking." },
  ],
  "cilantro": [
    { sub: "parsley + lime", ratio: "1:1, with a squeeze of lime", note: "For people who find cilantro soapy too." },
  ],
  "parsley": [
    { sub: "cilantro", ratio: "1:1 swap", note: "Stronger flavour." },
    { sub: "dried parsley", ratio: "1 tbsp fresh = 1 tsp dried" },
  ],
  "basil": [
    { sub: "dried basil", ratio: "1 tbsp fresh = 1 tsp dried" },
    { sub: "spinach + oregano", ratio: "In pesto: half spinach plus a pinch of dried oregano" },
  ],
  "tomato paste": [
    { sub: "tomato sauce", ratio: "1 tbsp paste = 3 tbsp sauce", note: "Reduce other liquid." },
    { sub: "ketchup", ratio: "1:1 swap", note: "Sweeter; small amounts only." },
  ],
  "canned tomatoes": [
    { sub: "fresh tomatoes", ratio: "1 can (400 g) = about 6 medium tomatoes, chopped and simmered" },
  ],
  "tomato sauce": [
    { sub: "tomato paste + water", ratio: "1 cup = 3/8 cup paste + 1/2 cup water" },
  ],
  "spinach": [
    { sub: "kale", ratio: "1:1 swap", note: "Remove stems; cook a few minutes longer." },
    { sub: "frozen spinach", ratio: "10 oz frozen = about 1 lb fresh", note: "Squeeze dry first." },
  ],
  // ---- stocks, fats, staples ----
  "chicken stock": [
    { sub: "bouillon + water", ratio: "1 cup = 1 cube or 1 tsp granules + 1 cup hot water" },
    { sub: "vegetable stock", ratio: "1:1 swap" },
  ],
  "beef stock": [
    { sub: "bouillon + water", ratio: "1 cup = 1 cube or 1 tsp granules + 1 cup hot water" },
    { sub: "mushroom stock + soy sauce", ratio: "1 cup + 1 tsp soy sauce", note: "Vegetarian with similar depth." },
  ],
  "olive oil": [
    { sub: "neutral oil", ratio: "1:1 swap", note: "Less flavour; fine for cooking." },
    { sub: "melted butter", ratio: "1:1 swap", note: "Lower smoke point." },
  ],
  "vegetable oil": [
    { sub: "melted butter", ratio: "1:1 swap" },
    { sub: "applesauce", ratio: "1:1 in baking", note: "Lower fat; denser crumb." },
  ],
  "rice": [
    { sub: "quinoa", ratio: "1:1 cooked", note: "Cooks in about 15 min." },
    { sub: "couscous", ratio: "1:1 cooked", note: "Ready in 5 min off the heat." },
  ],
  "pasta": [
    { sub: "rice noodles", ratio: "1:1 by weight", note: "Gluten-free; soak or boil briefly." },
  ],
  "bacon": [
    { sub: "pancetta", ratio: "1:1 swap" },
    { sub: "smoked paprika + oil", ratio: "For smoky flavour: 1/2 tsp smoked paprika per 4 slices", note: "Vegetarian; no crunch." },
  ],
  "chickpeas": [
    { sub: "white beans", ratio: "1:1 swap" },
  ],
  "black beans": [
    { sub: "pinto or kidney beans", ratio: "1:1 swap" },
  ],
};

const SUBS: Record<string, Substitution[]> = Object.fromEntries(
  Object.entries(TABLE).map(([k, v]) => [normalize(k), v])
);

/** Every ingredient the table knows, sorted, for a browse list. */
export function swapKeys(): string[] {
  return Object.keys(SUBS).sort();
}

export function findSwaps(name: string): Substitution[] {
  const k = normalize(name);
  if (!k) return [];
  if (SUBS[k]) return SUBS[k];
  // Only strip a leading amount/unit ("2 cups buttermilk", "1/2 cup of milk").
  // Never match a known word inside a different ingredient: "garlic powder" is
  // not "garlic", and "dried basil" is not "basil".
  const parsed = parseIngredientLine(name);
  if (parsed?.qty != null) {
    const rest = normalize(parsed.name.replace(/^of\s+/, ""));
    if (SUBS[rest]) return SUBS[rest];
  }
  return [];
}

/** Keys that start with what's been typed so far, for suggestions. */
export function suggestSwapKeys(prefix: string, limit = 8): string[] {
  const p = prefix.trim().toLowerCase();
  if (!p) return [];
  return swapKeys().filter((k) => k.startsWith(p) || k.includes(` ${p}`)).slice(0, limit);
}
