// Galley Plus entitlement + store purchase flow.
//
// The store SDK (expo-iap, StoreKit 2 / Play Billing) is a native module that
// does not exist in Expo Go, so it is loaded lazily inside try/catch: in Expo Go
// the app runs normally, Plus shows as "available in the store build", and
// __DEV__ builds get a "Unlock for testing" switch. The entitlement is cached on
// device, so once bought, Plus works offline forever.
import React, { createContext, useCallback, useEffect, useRef, useState } from "react";
import { LOCKED, PLUS_SKU, PlusState, PurchaseLike, grantsPlus, resolvePlus } from "@/domain/plus";
import { loadPlus, savePlus } from "@/store/storage";

type Status = "idle" | "loading" | "buying" | "restoring";

interface Ctx {
  plus: PlusState;
  ready: boolean;
  /** Store connected and the product exists (false in Expo Go / web / before setup). */
  storeAvailable: boolean;
  price: string | null;
  status: Status;
  error: string | null;
  /** Non-error info, e.g. a purchase waiting for payment or parental approval. */
  notice: string | null;
  buy: () => Promise<void>;
  restore: () => Promise<void>;
  /** __DEV__ only: flip the entitlement without a store, for Expo Go testing. */
  devSetUnlocked?: (on: boolean) => void;
}

const PlusContext = createContext<Ctx | null>(null);

// Sideload builds (the GitHub-built APK and the PWA for iOS / Windows / Linux)
// have no store to buy from: a store-signed purchase can't reach them. Builds
// made with EXPO_PUBLIC_GALLEY_PLUS_PREVIEW=1 include Plus outright. Store
// builds (EAS production) never set it, so they keep the one-time unlock.
const PREVIEW_UNLOCK = process.env.EXPO_PUBLIC_GALLEY_PLUS_PREVIEW === "1";
const PREVIEW_STATE: PlusState = { unlocked: true, source: "preview" };

type Iap = typeof import("expo-iap");
function loadIap(): Iap | null {
  if (process.env.EXPO_OS === "web") return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("expo-iap") as Iap;
  } catch {
    return null; // Expo Go: native module not in the binary
  }
}

export function PlusProvider({ children }: { children: React.ReactNode }) {
  const [plus, setPlus] = useState<PlusState>(LOCKED);
  const [ready, setReady] = useState(false);
  const [storeAvailable, setStoreAvailable] = useState(false);
  const [price, setPrice] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const iap = useRef<Iap | null>(null);
  const latest = useRef<PlusState>(LOCKED);

  const commit = useCallback((next: PlusState) => {
    if (next === latest.current) return;
    latest.current = next;
    setPlus(next);
    void savePlus(next);
  }, []);

  const applyPurchases = useCallback((purchases: PurchaseLike[] | null, fromRestore = false) => {
    commit(resolvePlus(latest.current, purchases, Date.now(), fromRestore));
  }, [commit]);

  useEffect(() => {
    let cancelled = false;
    const subs: { remove: () => void }[] = [];
    (async () => {
      const cached = await loadPlus().catch(() => LOCKED);
      if (cancelled) return;
      latest.current = cached; setPlus(cached); setReady(true);

      const mod = loadIap();
      iap.current = mod;
      if (!mod) { setStatus("idle"); return; }
      try {
        await mod.initConnection();
        subs.push(mod.purchaseUpdatedListener(async (p) => {
          if (p?.productId !== PLUS_SKU) return;
          if (!grantsPlus(p)) {
            // Pending (deferred payment, Ask to Buy): stay locked, stop the spinner, say why.
            setStatus("idle");
            if (p.purchaseState === "pending") setNotice("Payment pending. Plus unlocks as soon as the store confirms it.");
            return;
          }
          setNotice(null);
          applyPurchases([p]);
          setStatus("idle");
          try { await mod.finishTransaction({ purchase: p, isConsumable: false }); } catch { /* retried on next launch */ }
        }));
        subs.push(mod.purchaseErrorListener((e) => {
          setStatus("idle");
          if (mod.isUserCancelledError?.(e)) return;
          setError(e?.message ?? "The purchase didn't go through.");
        }));
        const products = await mod.fetchProducts({ skus: [PLUS_SKU], type: "in-app" });
        const product = (products ?? []).find((x) => x.id === PLUS_SKU);
        if (!cancelled && product) { setStoreAvailable(true); setPrice(product.displayPrice ?? null); }
        // Silent restore on launch (also finishes any purchase that wasn't acknowledged).
        const owned = await mod.getAvailablePurchases();
        if (!cancelled) applyPurchases(owned ?? []);
        for (const p of owned ?? []) {
          if (grantsPlus(p)) { try { await mod.finishTransaction({ purchase: p, isConsumable: false }); } catch {} }
        }
      } catch {
        // Store unreachable / not configured: keep the cached entitlement.
      } finally {
        if (!cancelled) setStatus("idle");
      }
    })();
    return () => {
      cancelled = true;
      subs.forEach((s) => s.remove());
      void iap.current?.endConnection?.().catch(() => {});
    };
  }, [applyPurchases]);

  const buy = useCallback(async () => {
    const mod = iap.current;
    setError(null); setNotice(null);
    if (!mod || !storeAvailable) { setError("Purchases work in the App Store / Play Store build."); return; }
    setStatus("buying");
    try {
      await mod.requestPurchase({
        request: { apple: { sku: PLUS_SKU }, google: { skus: [PLUS_SKU] } },
        type: "in-app",
      });
      // Outcome arrives via purchaseUpdatedListener / purchaseErrorListener.
    } catch (e: any) {
      setStatus("idle");
      if (!mod.isUserCancelledError?.(e)) setError(e?.message ?? "The purchase didn't go through.");
    }
  }, [storeAvailable]);

  const restore = useCallback(async () => {
    const mod = iap.current;
    setError(null);
    if (!mod) { setError("Restoring works in the App Store / Play Store build."); return; }
    setStatus("restoring");
    try {
      const owned = await mod.getAvailablePurchases();
      applyPurchases(owned ?? [], true);
      if (!(owned ?? []).some(grantsPlus) && !latest.current.unlocked) setError("No Galley Plus purchase found for this store account.");
    } catch (e: any) {
      setError(e?.message ?? "Couldn't reach the store. Try again when you're online.");
    } finally {
      setStatus("idle");
    }
  }, [applyPurchases]);

  const devSetUnlocked = __DEV__
    ? (on: boolean) => commit(on ? { unlocked: true, since: Date.now(), source: "dev" } : LOCKED)
    : undefined;

  return (
    <PlusContext.Provider value={{ plus: PREVIEW_UNLOCK ? PREVIEW_STATE : plus, ready, storeAvailable, price, status, error, notice, buy, restore, devSetUnlocked }}>
      {children}
    </PlusContext.Provider>
  );
}

export function usePlus(): Ctx {
  const c = React.use(PlusContext);
  if (!c) throw new Error("usePlus must be used within PlusProvider");
  return c;
}
