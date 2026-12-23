import React, { createContext, useCallback } from "react";
import { LoadStatus, usePersisted } from "@/components/use-persisted";
import { AllergenId, CustomRule, Severity, ShieldProfile, ShieldVerdict, verdictForRecipe, verdictForSwap } from "@/domain/shield";
import { loadShieldProfile, saveShieldProfile } from "@/store/storage";
import { Recipe, Substitution } from "@/domain/types";

interface Ctx {
  profile: ShieldProfile;
  status: LoadStatus;  // "failed": the saved profile can't be read, so nothing can be checked
  active: boolean;     // false when the shield is known to be empty
  toggleAvoid: (id: AllergenId) => void;
  setSeverity: (id: AllergenId, severity: Severity | undefined) => void; // undefined = clear override
  addCustomRule: (rule: CustomRule) => void;
  removeCustomRule: (index: number) => void;
  verdict: (recipe: Recipe) => ShieldVerdict;
  swapVerdict: (swap: Substitution) => ShieldVerdict;
}

const ShieldContext = createContext<Ctx | null>(null);

const DEFAULT_PROFILE: ShieldProfile = { avoid: [], severities: {}, customRules: [] };
const UNKNOWN: ShieldVerdict = {
  status: "caution", matchedAllergens: [], matchedCustomRules: [], recognizedCount: 0, totalCount: 0,
  reasons: ["Galley couldn't read your shield, so this hasn't been checked. Close and reopen the app."],
};

export function ShieldProvider({ children }: { children: React.ReactNode }) {
  const { value: profile, status, update } = usePersisted<ShieldProfile>(DEFAULT_PROFILE, loadShieldProfile, saveShieldProfile);

  const toggleAvoid = useCallback((id: AllergenId) => update((cur) => ({
    ...cur, avoid: cur.avoid.includes(id) ? cur.avoid.filter((a) => a !== id) : [...cur.avoid, id],
  })), [update]);

  const setSeverity = useCallback((id: AllergenId, severity: Severity | undefined) => update((cur) => {
    const severities = { ...cur.severities };
    if (severity === undefined) delete severities[id];
    else severities[id] = severity;
    return { ...cur, severities };
  }), [update]);

  const addCustomRule = useCallback((rule: CustomRule) =>
    update((cur) => ({ ...cur, customRules: [...cur.customRules, rule] })), [update]);

  const removeCustomRule = useCallback((index: number) =>
    update((cur) => ({ ...cur, customRules: cur.customRules.filter((_, i) => i !== index) })), [update]);

  // Never "no match" while the profile is unknown: that would clear a recipe the
  // person asked Galley to hide.
  const known = status === "ready";
  const verdict = useCallback((recipe: Recipe) => (known ? verdictForRecipe(recipe, profile) : UNKNOWN), [known, profile]);
  const swapVerdict = useCallback((swap: Substitution) => (known ? verdictForSwap(swap, profile) : UNKNOWN), [known, profile]);
  const active = !known || profile.avoid.length > 0 || profile.customRules.length > 0;

  return (
    <ShieldContext.Provider value={{ profile, status, active, toggleAvoid, setSeverity, addCustomRule, removeCustomRule, verdict, swapVerdict }}>
      {children}
    </ShieldContext.Provider>
  );
}

export function useShield(): Ctx {
  // React.use reads context (preferred over useContext per Expo guidance).
  const c = React.use(ShieldContext);
  if (!c) throw new Error("useShield must be used within ShieldProvider");
  return c;
}
