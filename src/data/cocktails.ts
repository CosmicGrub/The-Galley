import { Cocktail, ProduceGuide } from "../domain/types";

export const COCKTAILS: Cocktail[] = [
  {
    id: "gin-tonic", title: "Gin & Tonic", servings: 1, minutes: 2, tags: ["highball"],
    ingredients: [
      { name: "gin", qty: 50, unit: "ml" },
      { name: "tonic water", qty: 150, unit: "ml" },
      { name: "lime", qty: 1, unit: "count", optional: true },
      { name: "ice", staple: true },
    ],
    steps: ["Build over ice, garnish with lime."],
  },
  {
    id: "whiskey-sour", title: "Whiskey Sour", servings: 1, minutes: 3, tags: ["sour"],
    ingredients: [
      { name: "whiskey", qty: 60, unit: "ml" },
      { name: "lemon", qty: 25, unit: "ml" },
      { name: "sugar", qty: 20, unit: "ml", staple: true },
      { name: "egg", qty: 1, unit: "count", optional: true },
    ],
    steps: ["Shake hard with ice, strain."],
  },
  {
    id: "daiquiri", title: "Daiquiri", servings: 1, minutes: 3, tags: ["sour"],
    ingredients: [
      { name: "rum", qty: 60, unit: "ml" },
      { name: "lime", qty: 25, unit: "ml" },
      { name: "sugar", qty: 20, unit: "ml", staple: true },
    ],
    steps: ["Shake with ice, strain into a coupe."],
  },
  {
    id: "negroni", title: "Negroni", servings: 1, minutes: 2, tags: ["stirred"],
    ingredients: [
      { name: "gin", qty: 30, unit: "ml" },
      { name: "campari", qty: 30, unit: "ml" },
      { name: "sweet vermouth", qty: 30, unit: "ml" },
    ],
    steps: ["Stir over ice, strain, orange twist."],
  },
];

export const PRODUCE: ProduceGuide[] = [
  { name: "avocado", ripeSigns: "Yields to gentle pressure; skin darkens.", ripenFaster: "In a paper bag with a banana.", storage: "Fridge once ripe to pause it.", shelfLifeDays: 4 },
  { name: "banana", ripeSigns: "Yellow with small brown specks.", ripenFaster: "Warm spot, out of the bag.", storage: "Separate from other fruit; fridge slows it (skin browns, flesh fine).", shelfLifeDays: 5 },
  { name: "mango", ripeSigns: "Gives slightly, fruity smell at the stem.", ripenFaster: "Paper bag at room temp.", storage: "Counter until ripe, then fridge.", shelfLifeDays: 5 },
  { name: "tomato", ripeSigns: "Deep color, slight give, sweet smell.", ripenFaster: "Stem-side down on the counter.", storage: "Never the fridge — it kills flavor.", shelfLifeDays: 5 },
  { name: "melon", ripeSigns: "Heavy for size; sweet smell at the blossom end.", ripenFaster: "Room temp a day or two.", storage: "Whole on counter; cut in fridge.", shelfLifeDays: 5 },
];
