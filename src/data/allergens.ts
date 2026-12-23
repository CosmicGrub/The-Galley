// Allergen vocabulary: powers Allergen Shield verdicts (domain/shield.ts) for
// recipe ingredients, pasted labels and kitchen swaps.
//
// Covers the 9 major US allergens (FALCPA + the FASTER Act's sesame), plus rye,
// barley and molluscs, because people who avoid gluten or shellfish avoid those too.
//
// How it's used: text is split into words, plurals are folded, and at each
// position the LONGEST phrase below wins. That is what lets "peanut butter" mean
// peanut and not milk, and "rice flour" mean nothing while "flour" means gluten.
//
// Two strengths:
//   contains  it is that allergen, or is normally made from it
//   possible  depends on the brand or recipe (noodles, tortilla, oats, chocolate).
//             Shown as "check first", never as a clear result.
//
// When adding a term, prefer a false alarm to a miss. NEUTRAL phrases switch a
// warning off, so only add one when the phrase can't contain the allergen.
import type { AllergenId } from "../domain/shield";

export const ALLERGEN_LABEL: Record<AllergenId, string> = {
  milk: "Milk", egg: "Egg", fish: "Fish", shellfish: "Shellfish",
  "tree-nut": "Tree nut", peanut: "Peanut", gluten: "Wheat/Gluten",
  soy: "Soy", sesame: "Sesame",
};

export interface AllergenTerm {
  contains: AllergenId[];
  possible: AllergenId[];
}

type Row = [contains: string, possible: string, phrases: string];

// Comma-separated phrases sharing the same allergens. Singular or plural both work.
const ROWS: Row[] = [
  // ---- milk ----
  ["milk", "", `milk, dairy, lactose, whey, casein, caseinate, milkfat, butterfat, buttermilk, butteroil,
    butter, ghee, cream, creme, crema, half and half, yogurt, yoghurt, yoghourt, kefir, curd, quark, skyr,
    paneer, labneh, lactalbumin, lactoglobulin, lactoferrin, milkshake, cheesecake, butterscotch, bechamel, alfredo,
    tzatziki, raita, lassi, gelato, dulce de leche, leche, cheese, cheesy, parmesan, parmigiano, reggiano, pecorino,
    romano, asiago, mozzarella, burrata, feta, cheddar, gouda, edam, brie, camembert, ricotta, mascarpone,
    gorgonzola, roquefort, stilton, gruyere, emmental, emmenthal, provolone, manchego, halloumi, havarti,
    monterey jack, pepper jack, colby, cotija, queso, velveeta, neufchatel, fontina, limburger, muenster, fromage`],
  ["milk", "egg", "ice cream, tiramisu"],
  ["milk", "soy", "milk chocolate, white chocolate"],
  ["", "milk", "margarine, caramel, toffee, fudge, pudding, creamer, rennet, ganache"],
  ["", "milk,soy", "chocolate"],
  // ---- egg ----
  ["egg", "", `egg, yolk, albumen, ovalbumin, ovomucoid, ovomucin, lysozyme, mayonnaise, mayo, meringue, aioli,
    frittata, omelet, omelette, tartar sauce, tartare sauce, remoulade`],
  ["egg", "milk", "egg substitute, hollandaise, bearnaise, quiche, quiches"],
  ["egg,milk", "", "custard, eggnog, lemon curd, caesar salad, ranch dressing"],
  ["", "egg", "egg replacer, albumin"],
  ["", "egg,milk", "ranch, batter"],
  ["egg,milk,fish", "", "caesar dressing"],
  // ---- fish ----
  ["fish", "", `fish, salmon, tuna, cod, codfish, haddock, halibut, tilapia, trout, anchovy, sardine, mackerel,
    herring, pollock, pollack, flounder, catfish, swordfish, monkfish, snapper, grouper, mahi, sea bass, bass, eel, carp,
    turbot, plaice, kipper, roe, caviar, bonito, dashi, katsuobushi, isinglass, barramundi, branzino, hake,
    whiting, sturgeon, perch, lox, dover sole, lemon sole, sole fillet, bouillabaisse, nam pla, nuoc mam`],
  ["fish", "gluten,soy", "worcestershire, worcester sauce"],
  ["fish", "shellfish,egg,gluten,soy", "surimi, imitation crab, crab stick, seafood stick"],
  ["fish,shellfish", "", "seafood"],
  ["", "fish", "sole, omega 3"],
  ["", "fish,shellfish", "kimchi, sushi"],
  // ---- shellfish (crustaceans, plus molluscs) ----
  ["shellfish", "", `shellfish, crustacean, mollusc, mollusk, shrimp, prawn, crab, crabmeat, lobster, crayfish, crawfish,
    krill, langoustine, langostino, scampi, clam, mussel, oyster, scallop, squid, calamari, octopus, cuttlefish,
    snail, escargot, abalone, conch, whelk, cockle, periwinkle`],
  ["shellfish", "soy,gluten", "oyster sauce"],
  // ---- tree nuts ---- (FDA's 2025 guidance drops coconut from its list; it stays here
  // because many people who avoid tree nuts still avoid it)
  ["tree-nut", "", `almond, almondmilk, almondine, amandine, cashew, walnut, pecan, pistachio, hazelnut, filbert, macadamia,
    brazil nut, pine nut, pinenut, pignoli, chestnut, tree nut, marzipan, frangipane, amaretti, hickory nut,
    almond milk, cashew milk, hazelnut milk, walnut milk, macadamia milk, pistachio milk, nut milk,
    almond butter, cashew butter, hazelnut butter, walnut butter, pecan butter, pistachio butter, macadamia butter,
    almond flour, cashew flour, hazelnut flour, chestnut flour, almond cream, cashew cream, cashew cheese,
    almond cheese, almond yogurt, cashew yogurt,
    coconut, coconut milk, coconut cream, cream of coconut, creamed coconut, coconut butter, coconut flour,
    coconut yogurt, coconut yoghurt`],
  ["", "tree-nut", "coconut oil, coconut aminos, coconut sugar, coconut water"],
  ["tree-nut", "peanut", "nut, mixed nut, nut butter, praline"],
  ["tree-nut", "egg,milk", "nougat, macaron"],
  ["tree-nut,milk,soy", "", "nutella, gianduja"],
  ["tree-nut,milk", "", "pesto"],
  ["", "tree-nut", "falernum, orgeat, amaretto"],
  // ---- peanut ----
  ["peanut", "", "peanut, groundnut, ground nut, monkey nut, goober, arachis, peanut butter, peanut milk, peanut flour"],
  ["", "peanut,soy", "satay"],
  ["", "peanut", "lupin, lupine"],
  // ---- wheat / gluten ----
  ["gluten", "", `wheat, wholewheat, wholemeal, wheatgerm, breadstick, rusk, strudel, gluten, flour, bread, breadcrumb, breaded, breading, pasta, rye, barley, malt, malted, spelt,
    kamut, khorasan, farro, freekeh, einkorn, emmer, durum, semolina, triticale, bulgur, bulgar, bulghur, couscous, seitan,
    farina, graham, matzo, matzah, matzoh, panko, crouton, cracker, crispbread, flatbread, pita, naan, ciabatta, baguette,
    focaccia, sourdough, bagel, bun, pretzel, spaghetti, macaroni, penne, rigatoni, linguine, fettuccine,
    fusilli, farfalle, orzo, udon, ramen, lasagna, lasagne, gnocchi, phyllo, filo, wonton, gyoza, dumpling, tempura,
    beer, lager, stout, ale, flour tortilla, oyster cracker, grape nut, roti, chapati, brewer yeast, brewers yeast`],
  ["gluten", "egg,milk", `cake, cookie, biscuit, pastry, pie crust, muffin, brownie, doughnut, donut, waffle, pancake,
    crepe, croissant, brioche, challah, scone, shortbread, gingerbread, ravioli, tortellini, pizza, egg roll wrapper,
    cake flour, cake mix, pancake mix`],
  ["gluten", "milk", "roux"],
  ["egg,gluten", "", "egg noodle, egg pasta"],
  ["", "gluten", `noodle, tortilla, wrap, wholegrain, whole grain, multigrain, oatmilk, oat, oatmeal, oat milk, oat flour, bran, cereal, vermicelli, soba, malt vinegar,
    breakfast cereal, spring roll, stuffing`],
  ["", "gluten,egg,milk", "cornbread, corn bread"],
  ["", "gluten,tree-nut", "granola, muesli"],
  ["", "gluten,soy", "bouillon, stock cube, hydrolyzed vegetable protein, hydrolysed vegetable protein, gravy"],
  // ---- soy ----
  ["soy", "", `soy, soya, soybean, soyabean, soja, edamame, tofu, tempeh, natto, okara, yuba, soymilk, bean curd,
    soy milk, soya milk, soy butter, soy flour, soya flour, soy cream, soya cream, soy yogurt, soya yogurt,
    soy cheese, soy nut, textured vegetable protein, tvp, liquid amino`],
  ["soy", "gluten", "miso, tamari, gochujang, doenjang, black bean sauce"],
  ["soy,gluten", "", "soy sauce, soya sauce, shoyu, teriyaki, ponzu"],
  ["soy,gluten", "sesame", "hoisin"],
  ["", "soy", "vegetable protein"],
  ["", "soy,egg", "lecithin"],
  ["", "tree-nut,soy", "plant milk, plant based milk, non dairy milk, nondairy milk"],
  // ---- sesame ----
  ["sesame", "", "sesame, sesame oil, tahini, tahina, hummus, houmous, hummous, hommus, halva, halvah, gomasio, benne, gingelly, baba ganoush"],
  ["sesame,fish", "", "furikake"],
  ["sesame,tree-nut", "", "dukkah"],
  ["", "sesame", "zaatar, za atar"],
];

// Contain an allergen word but not the allergen.
const NEUTRAL = `
  rice milk, hemp milk, pea milk, milk thistle, cream of tartar, cream soda,
  cocoa butter, cacao butter, shea butter, apple butter, pumpkin butter, sunflower butter, sunflower seed butter,
  butter bean, butter lettuce, flax egg, chia egg, vegan egg, egg plant,
  oyster mushroom, king oyster mushroom, crab apple, water chestnut, tiger nut, corn nut, shea nut, kola nut,
  rice flour, corn flour, potato flour, tapioca flour, chickpea flour, gram flour, buckwheat flour, cassava flour,
  sorghum flour, millet flour, teff flour, quinoa flour, lentil flour, arrowroot flour, plantain flour,
  rice noodle, glass noodle, mung bean noodle, kelp noodle, shirataki noodle, sweet potato noodle, zucchini noodle,
  rice vermicelli, rice pasta, corn pasta, lentil pasta, chickpea pasta, quinoa pasta, spaghetti squash,
  rice cake, rice cracker, corn tortilla, rice paper wrap, rice bran, corn bran, ginger beer, root beer
`;

/** Fold accents, case and simple plurals so "Crème", "ANCHOVIES" and "anchovy" line up. */
export function foldWord(word: string): string {
  const w = word.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (w.length <= 3) return w;
  if (w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.endsWith("ie")) return w.slice(0, -2) + "y";
  if (/(oes|shes|ches|xes|sses)$/.test(w)) return w.slice(0, -2);
  if (w.endsWith("s") && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
  return w;
}

/** Letters and digits in any script are words; everything else separates them. */
export function foldWords(text: string): string[] {
  return (text.normalize("NFKC").match(/[\p{L}\p{N}\p{M}]+/gu) ?? []).map(foldWord);
}

const list = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

const TERMS = new Map<string, AllergenTerm>();
for (const [contains, possible, phrases] of ROWS) {
  for (const phrase of list(phrases)) {
    TERMS.set(foldWords(phrase).join(" "), { contains: list(contains), possible: list(possible) });
  }
}
for (const phrase of list(NEUTRAL)) TERMS.set(foldWords(phrase).join(" "), { contains: [], possible: [] });

export const MAX_TERM_WORDS = Math.max(...[...TERMS.keys()].map((k) => k.split(" ").length));

/** Look up an already folded phrase ("soy sauce", "egg yolk"). */
export function lookupTerm(foldedPhrase: string): AllergenTerm | undefined {
  return TERMS.get(foldedPhrase);
}
