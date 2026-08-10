// Persistence. Per Expo guidance we do NOT use @react-native-async-storage —
// expo-sqlite/kv-store is the modern, SQLite-backed drop-in. Same simple KV API,
// no native build step, and a clean path to full SQLite when data outgrows KV.

import Storage from "expo-sqlite/kv-store";
import { PantryItem } from "@/domain/types";

const K_PANTRY = "galley:pantry:v1";
const K_PRICES = "galley:prices:v1";
const K_PLAN = "galley:mealplan:v1";

export async function loadPantry(): Promise<PantryItem[]> {
  const raw = await Storage.getItem(K_PANTRY);
  return raw ? (JSON.parse(raw) as PantryItem[]) : [];
}
export async function savePantry(items: PantryItem[]): Promise<void> {
  await Storage.setItem(K_PANTRY, JSON.stringify(items));
}

export interface PriceMemory { [store: string]: { [item: string]: number } }
export async function loadPrices(): Promise<PriceMemory> {
  const raw = await Storage.getItem(K_PRICES);
  return raw ? JSON.parse(raw) : {};
}
export async function rememberPrice(store: string, item: string, price: number): Promise<void> {
  const p = await loadPrices();
  p[store] = p[store] || {};
  p[store][item] = price;
  await Storage.setItem(K_PRICES, JSON.stringify(p));
}

export interface PlanSettings { nights: number }
export async function loadPlanSettings(): Promise<PlanSettings> {
  const raw = await Storage.getItem(K_PLAN);
  return raw ? (JSON.parse(raw) as PlanSettings) : { nights: 3 };
}
export async function savePlanSettings(settings: PlanSettings): Promise<void> {
  await Storage.setItem(K_PLAN, JSON.stringify(settings));
}

export function newItem(name: string, opts: Partial<PantryItem> = {}): PantryItem {
  return { name, addedAt: Date.now(), ...opts };
}

// --- v0.4: shopping list (shared by Cook's "almost" list, Plan gaps, and Tare) ---
const K_SHOP = "galley:shopping:v1";
export async function loadShopping(): Promise<string[]> {
  const raw = await Storage.getItem(K_SHOP);
  return raw ? (JSON.parse(raw) as string[]) : [];
}
export async function saveShopping(items: string[]): Promise<void> {
  await Storage.setItem(K_SHOP, JSON.stringify(items));
}

// --- v0.4: user-added recipes (merged into the matcher pool) ---
import { Recipe } from "@/domain/types";
const K_RECIPES = "galley:userRecipes:v1";
export async function loadUserRecipes(): Promise<Recipe[]> {
  const raw = await Storage.getItem(K_RECIPES);
  return raw ? (JSON.parse(raw) as Recipe[]) : [];
}
export async function saveUserRecipes(recipes: Recipe[]): Promise<void> {
  await Storage.setItem(K_RECIPES, JSON.stringify(recipes));
}
