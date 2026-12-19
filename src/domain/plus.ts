// Galley Plus — the one-time unlock (decided 2026-12-18: free core, one purchase,
// no subscription, no account). Pure logic only; the store SDK lives in
// src/components/plus-provider.tsx so this stays testable in Node.

/** Store product id. Create a non-consumable / one-time product with this id in
 *  App Store Connect and Play Console (see docs/release/STORE_RUNBOOK.md). */
export const PLUS_SKU = "galley_plus";

export type PlusFeature = "plan" | "journal";

export const PLUS_FEATURES: { id: PlusFeature; emoji: string; title: string; body: string }[] = [
  { id: "plan", emoji: "🗓", title: "Plan", body: "A few nights built from what you have, plus one shopping list for the gaps." },
  { id: "plan", emoji: "🧹", title: "Use it all", body: "The 2–3 recipes that clear the most of your fridge." },
  { id: "journal", emoji: "📸", title: "Cook Journal", body: "Plate photos, ratings, notes and your cooking history." },
];

/** What's always free. Kept here so the paywall copy and tests agree. */
export const FREE_FEATURES = ["Cook (one thing to make)", "Pantry + expiry", "Barcode scan", "Allergen Shield", "Tare", "Kitchen (Ripe + Swap)", "Cook Mode"];

export interface PlusState {
  unlocked: boolean;
  since?: number;                       // epoch ms of first unlock
  source?: "purchase" | "restore" | "dev" | "preview";
}

export const LOCKED: PlusState = { unlocked: false };

/** Minimal purchase shape we rely on (matches OpenIAP's Purchase). */
export interface PurchaseLike { productId: string; purchaseState?: string }

/** A purchase grants Plus only when it is ours and actually completed (not pending). */
export function grantsPlus(p: PurchaseLike | null | undefined): boolean {
  if (!p || p.productId !== PLUS_SKU) return false;
  return p.purchaseState == null || p.purchaseState === "purchased";
}

/**
 * Merge the cached entitlement with what the store reports. Store answers can
 * only *grant*: an unreachable store, a signed-out account or an empty list
 * never re-locks someone who paid (offline-first, no server to check refunds).
 */
export function resolvePlus(cached: PlusState, purchases: PurchaseLike[] | null, now = Date.now(), fromRestore = false): PlusState {
  const owned = (purchases ?? []).some(grantsPlus);
  if (owned && !cached.unlocked) return { unlocked: true, since: now, source: fromRestore ? "restore" : "purchase" };
  return cached;
}

export function canUse(state: PlusState, _feature: PlusFeature): boolean {
  return state.unlocked;
}
