import { ProduceGuide } from "../domain/types";

// Produce ripeness/storage guide — powers Kitchen ▸ Ripe. Pure reference data.
export const PRODUCE: ProduceGuide[] = [
  { name: "avocado", ripeSigns: "Yields to gentle pressure; skin darkens.", ripenFaster: "In a paper bag with a banana.", storage: "Fridge once ripe to pause it.", shelfLifeDays: 4 },
  { name: "banana", ripeSigns: "Yellow with small brown specks.", ripenFaster: "Warm spot, out of the bag.", storage: "Separate from other fruit; fridge slows it (skin browns, flesh fine).", shelfLifeDays: 5 },
  { name: "mango", ripeSigns: "Gives slightly, fruity smell at the stem.", ripenFaster: "Paper bag at room temp.", storage: "Counter until ripe, then fridge.", shelfLifeDays: 5 },
  { name: "tomato", ripeSigns: "Deep color, slight give, sweet smell.", ripenFaster: "Stem-side down on the counter.", storage: "Never the fridge — it kills flavor.", shelfLifeDays: 5 },
  { name: "melon", ripeSigns: "Heavy for size; sweet smell at the blossom end.", ripenFaster: "Room temp a day or two.", storage: "Whole on counter; cut in fridge.", shelfLifeDays: 5 },
];
