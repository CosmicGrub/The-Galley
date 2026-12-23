// Ingredient normalization — the unglamorous part that makes matching actually work.
// "Scallions", "green onion", "spring onions" must all collapse to one canonical name,
// or the matcher silently fails and the user thinks the app is dumb.

const ALIASES: Record<string, string> = {
  "scallion": "green onion",
  "scallions": "green onion",
  "spring onion": "green onion",
  "spring onions": "green onion",
  "green onions": "green onion",
  "garbanzo": "chickpeas",
  "garbanzos": "chickpeas",
  "garbanzo beans": "chickpeas",
  "coriander leaves": "cilantro",
  "fresh coriander": "cilantro",
  "courgette": "zucchini",
  "aubergine": "eggplant",
  "capsicum": "bell pepper",
  "bell peppers": "bell pepper",
  "passata": "tomato sauce",
  "chickpea": "chickpeas",
  "tinned tomatoes": "canned tomatoes",
  "tinned tomato": "canned tomatoes",
  "canned tomato": "canned tomatoes",
  // names saved by versions that stripped the "s" from "-us" words
  "hummu": "hummus",
  "couscou": "couscous",
  "asparagu": "asparagus",
  "parmigiano": "parmesan",
  "parmigiano reggiano": "parmesan",
  "parmesan cheese": "parmesan",
  "evoo": "olive oil",
  "extra virgin olive oil": "olive oil",
  "kosher salt": "salt",
  "sea salt": "salt",
  "table salt": "salt",
  "black pepper": "pepper",
  "ground black pepper": "pepper",
  "all purpose flour": "flour",
  "all-purpose flour": "flour",
  "plain flour": "flour",
  "caster sugar": "sugar",
  "granulated sugar": "sugar",
  "unsalted butter": "butter",
  "salted butter": "butter",
  "spaghetti": "pasta",
  "penne": "pasta",
  "rigatoni": "pasta",
  "linguine": "pasta",
  "eggs": "egg",
  "large eggs": "egg",
  "garlic cloves": "garlic",
  "clove garlic": "garlic",
  "lemons": "lemon",
  "limes": "lime",
  "onions": "onion",
  "yellow onion": "onion",
  "red onions": "onion",
  "tomatoes": "tomato",
  "potatoes": "potato",
  "chicken breast": "chicken",
  "chicken breasts": "chicken",
  "chicken thighs": "chicken",
};

// strip trailing plural 's' for simple cases not covered by the alias table
function depluralize(s: string): string {
  if (s.endsWith("ies")) return s.slice(0, -3) + "y";
  if (s.endsWith("oes")) return s.slice(0, -2);
  if (s.endsWith("s") && !s.endsWith("ss") && !s.endsWith("us")) return s.slice(0, -1);
  return s;
}

export function normalize(raw: string): string {
  let s = raw.trim().toLowerCase().replace(/\s+/g, " ");
  // remove parentheticals and leading descriptors that don't change identity
  s = s.replace(/\(.*?\)/g, "").trim();
  if (ALIASES[s]) return ALIASES[s];
  const dp = depluralize(s);
  if (ALIASES[dp]) return ALIASES[dp];
  return dp;
}
