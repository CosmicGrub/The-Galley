import React, { createContext, useEffect, useState, useCallback } from "react";
import { AllergenId, CustomRule, Severity, ShieldProfile, ShieldVerdict, verdictForRecipe } from "@/domain/shield";
import { loadShieldProfile, saveShieldProfile } from "@/store/storage";
import { Recipe } from "@/domain/types";

interface Ctx {
  profile: ShieldProfile;
  ready: boolean;
  toggleAvoid: (id: AllergenId) => void;
  setSeverity: (id: AllergenId, severity: Severity | undefined) => void; // undefined = clear override
  addCustomRule: (rule: CustomRule) => void;
  removeCustomRule: (index: number) => void;
  verdict: (recipe: Recipe) => ShieldVerdict; // memoized per (recipe.id, profile)
}

const ShieldContext = createContext<Ctx | null>(null);

const DEFAULT_PROFILE: ShieldProfile = { avoid: [], severities: {}, customRules: [] };

export function ShieldProvider({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<ShieldProfile>(DEFAULT_PROFILE);
  const [ready, setReady] = useState(false);

  useEffect(() => { loadShieldProfile().then((p) => { setProfile(p); setReady(true); }); }, []);

  const toggleAvoid = useCallback((id: AllergenId) => {
    setProfile((cur) => {
      const has = cur.avoid.includes(id);
      const next = { ...cur, avoid: has ? cur.avoid.filter((a) => a !== id) : [...cur.avoid, id] };
      void saveShieldProfile(next);
      return next;
    });
  }, []);

  const setSeverity = useCallback((id: AllergenId, severity: Severity | undefined) => {
    setProfile((cur) => {
      const severities = { ...cur.severities };
      if (severity === undefined) delete severities[id];
      else severities[id] = severity;
      const next = { ...cur, severities };
      void saveShieldProfile(next);
      return next;
    });
  }, []);

  const addCustomRule = useCallback((rule: CustomRule) => {
    setProfile((cur) => {
      const next = { ...cur, customRules: [...cur.customRules, rule] };
      void saveShieldProfile(next);
      return next;
    });
  }, []);

  const removeCustomRule = useCallback((index: number) => {
    setProfile((cur) => {
      const next = { ...cur, customRules: cur.customRules.filter((_, i) => i !== index) };
      void saveShieldProfile(next);
      return next;
    });
  }, []);

  const verdict = useCallback((recipe: Recipe) => verdictForRecipe(recipe, profile), [profile]);

  return (
    <ShieldContext.Provider value={{ profile, ready, toggleAvoid, setSeverity, addCustomRule, removeCustomRule, verdict }}>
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
