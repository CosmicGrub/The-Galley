// Persistence. Per Expo guidance we do NOT use @react-native-async-storage —
// expo-sqlite/kv-store is the modern, SQLite-backed drop-in (native; the web/PWA
// build uses IndexedDB via src/store/kv.web.ts). Same simple KV API,
// no native build step, and a clean path to full SQLite when data outgrows KV.

import { kv as Storage } from "@/store/kv";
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

// --- Allergen Shield (Round 1): personal avoid-list + custom rules ---
// Unlike the loaders above, this one guards JSON.parse with a try/catch and
// falls back to a safe default on corrupt/incompatible data. That's a
// deliberate, spec-mandated deviation for this new feature only — see
// docs/superpowers/specs/2026-08-09-allergen-shield-design.md's "Persistence"
// section, which explicitly says not to retrofit the older loaders above.
import { ShieldProfile } from "@/domain/shield";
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

// --- Cook Journal (Round 2): log of what's actually been cooked ---
// Same deliberate deviation as Shield above (guarded JSON.parse + safe
// default fallback) rather than the older loaders' unguarded parse — see
// docs/superpowers/specs/2026-08-10-cook-journal-design.md's "Persistence"
// section.
import { CookJournal } from "@/domain/cookjournal";
const K_JOURNAL = "galley:cookjournal:v1";
const DEFAULT_JOURNAL: CookJournal = { entries: [] };

export async function loadCookJournal(): Promise<CookJournal> {
  const raw = await Storage.getItem(K_JOURNAL);
  if (!raw) return DEFAULT_JOURNAL;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.entries)) return DEFAULT_JOURNAL;
    return parsed as CookJournal;
  } catch {
    return DEFAULT_JOURNAL; // corrupt/incompatible data never blocks app boot
  }
}
export async function saveCookJournal(journal: CookJournal): Promise<void> {
  await Storage.setItem(K_JOURNAL, JSON.stringify(journal));
}

// --- 0.7.0: barcode memory (code → name you confirmed), so repeat scans work offline ---
// Guarded parse like Shield/Journal: corrupt data never blocks a scan.
import { BarcodeMemory } from "@/domain/barcode";
const K_BARCODES = "galley:barcodes:v1";

export async function loadBarcodeMemory(): Promise<BarcodeMemory> {
  const raw = await Storage.getItem(K_BARCODES);
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as BarcodeMemory) : {};
  } catch {
    return {};
  }
}
export async function saveBarcodeMemory(memory: BarcodeMemory): Promise<void> {
  await Storage.setItem(K_BARCODES, JSON.stringify(memory));
}

// --- 0.7.0: Galley Plus entitlement cache (works offline after one purchase) ---
import { PlusState, LOCKED } from "@/domain/plus";
const K_PLUS = "galley:plus:v1";

export async function loadPlus(): Promise<PlusState> {
  const raw = await Storage.getItem(K_PLUS);
  if (!raw) return LOCKED;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && typeof parsed.unlocked === "boolean" ? (parsed as PlusState) : LOCKED;
  } catch {
    return LOCKED;
  }
}
export async function savePlus(state: PlusState): Promise<void> {
  await Storage.setItem(K_PLUS, JSON.stringify(state));
}
