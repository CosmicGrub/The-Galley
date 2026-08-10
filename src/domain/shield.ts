// Allergen Shield — rule engine. Pure domain logic: given a user's ShieldProfile
// (allergen avoid-list + per-allergen severities + free-text custom rules),
// decide whether a recipe or a pasted ingredient-label is safe/caution/avoid,
// and explain why. Composes on top of src/data/allergens.ts's ingredient →
// allergen map; never touches matcher.ts's scoring/ranking (see the design
// spec's "Non-goals" — Shield filters/annotates matcher output, it doesn't
// change how matching works). Pure module: no React, no platform/storage
// imports — same discipline as matcher.ts/combo.ts.
import { Recipe } from "./types";
import { normalize } from "./normalize";
import { allergensForIngredient, ALLERGEN_LABEL } from "../data/allergens";

export type AllergenId = string; // e.g. "milk" | "egg" | "peanut" | ... (open set, see Non-goals)
export type Severity = "caution" | "avoid";

export interface CustomRule {
  term: string;              // free-text, matched case-insensitively as a substring
  action: "warn" | "block";  // warn ~ caution severity, block ~ avoid severity
}

export interface ShieldProfile {
  avoid: AllergenId[];                                // allergens the user is avoiding
  severities: Partial<Record<AllergenId, Severity>>;  // per-allergen override; unset = "avoid" (strictest default)
  customRules: CustomRule[];
}

export type ShieldStatus = "safe" | "caution" | "avoid";

export interface ShieldVerdict {
  status: ShieldStatus;
  matchedAllergens: AllergenId[];   // which of the user's avoided allergens were found
  matchedCustomRules: CustomRule[]; // which custom rules fired
  reasons: string[];                // human-readable lines for the "why" sheet
  recognizedCount: number;          // ingredients Galley could map to an allergen (or confidently map to none)
  totalCount: number;               // total ingredients checked
}

// Worst-of ordering used to combine every candidate status found across a
// recipe/label: avoid > caution > safe.
const STATUS_RANK: Record<ShieldStatus, number> = { safe: 0, caution: 1, avoid: 2 };
function worse(a: ShieldStatus, b: ShieldStatus): ShieldStatus {
  return STATUS_RANK[b] > STATUS_RANK[a] ? b : a;
}

function emptyVerdict(): ShieldVerdict {
  return { status: "safe", matchedAllergens: [], matchedCustomRules: [], reasons: [], recognizedCount: 0, totalCount: 0 };
}

// Defensive normalization: a ShieldProfile that's missing/malformed fields
// (e.g. `{}`, or partial data mid-migration from storage) never crashes the
// engine — it degrades to "nothing is in the shield" instead of throwing.
function safeProfile(profile: ShieldProfile | null | undefined): ShieldProfile {
  if (!profile || typeof profile !== "object") return { avoid: [], severities: {}, customRules: [] };
  return {
    avoid: Array.isArray(profile.avoid) ? profile.avoid : [],
    severities: profile.severities && typeof profile.severities === "object" ? profile.severities : {},
    customRules: Array.isArray(profile.customRules) ? profile.customRules : [],
  };
}

// undefined = this allergen isn't in the user's avoid-list at all (irrelevant).
// Otherwise the explicit per-allergen override, defaulting to "avoid" (the
// strictest option) when unset — per the design spec's severity resolution.
function effectiveSeverity(profile: ShieldProfile, allergen: AllergenId): Severity | undefined {
  if (!profile.avoid.includes(allergen)) return undefined;
  return profile.severities[allergen] ?? "avoid";
}

function customRuleMatches(rule: CustomRule, raw: string, normalized: string): boolean {
  const term = typeof rule?.term === "string" ? rule.term.trim().toLowerCase() : "";
  if (!term) return false;
  return raw.toLowerCase().includes(term) || normalized.includes(term);
}

// Runs the custom-rule pass against one piece of text (an ingredient's raw
// name, or the whole pasted label), folding any new matches into the shared
// accumulators. `seen` dedupes so the same rule firing more than once only
// produces one reason line / one matchedCustomRules entry.
function applyCustomRules(
  raw: string,
  rules: CustomRule[],
  seen: Set<string>,
  matchedCustomRules: CustomRule[],
  reasons: string[]
): ShieldStatus {
  const normalized = normalize(raw);
  let worst: ShieldStatus = "safe";
  for (const rule of rules) {
    if (!rule || typeof rule.term !== "string") continue;
    if (!customRuleMatches(rule, raw, normalized)) continue;
    const key = `${rule.action}:${rule.term.trim().toLowerCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      matchedCustomRules.push(rule);
      reasons.push(`Matches your custom rule '${rule.term.trim()}'`);
    }
    const sev: ShieldStatus = rule.action === "block" ? "avoid" : "caution";
    worst = worse(worst, sev);
  }
  return worst;
}

// Runs the allergen-map pass for one ingredient name/phrase, folding new
// matches into the shared accumulator (deduped the same way as custom rules —
// each allergen contributes at most one reason line).
function applyAllergenMap(
  rawName: string,
  profile: ShieldProfile,
  matchedAllergens: Set<AllergenId>,
  reasons: string[]
): { status: ShieldStatus; recognized: boolean } {
  const allergens = allergensForIngredient(rawName);
  if (allergens === undefined) return { status: "safe", recognized: false };

  let status: ShieldStatus = "safe";
  for (const allergen of allergens) {
    const sev = effectiveSeverity(profile, allergen);
    if (!sev) continue; // mapped, but not something this user is avoiding
    if (!matchedAllergens.has(allergen)) {
      matchedAllergens.add(allergen);
      const label = ALLERGEN_LABEL[allergen] ?? allergen;
      reasons.push(`Contains ${rawName.trim()} (${label} — in your shield)`);
    }
    status = worse(status, sev);
  }
  return { status, recognized: true };
}

// Safety verdict for one recipe against a shield profile. Never throws —
// malformed recipe/profile shapes degrade to a safe empty verdict.
export function verdictForRecipe(recipe: Recipe, profile: ShieldProfile): ShieldVerdict {
  try {
    const p = safeProfile(profile);
    const ingredients = Array.isArray(recipe?.ingredients) ? recipe.ingredients : [];

    const matchedAllergens = new Set<AllergenId>();
    const matchedCustomRules: CustomRule[] = [];
    const seenRules = new Set<string>();
    const reasons: string[] = [];
    let status: ShieldStatus = "safe";
    let recognizedCount = 0;

    for (const ing of ingredients) {
      const rawName = typeof ing?.name === "string" ? ing.name : "";
      if (!rawName.trim()) continue;

      const mapResult = applyAllergenMap(rawName, p, matchedAllergens, reasons);
      if (mapResult.recognized) recognizedCount++;
      status = worse(status, mapResult.status);

      const ruleStatus = applyCustomRules(rawName, p.customRules, seenRules, matchedCustomRules, reasons);
      status = worse(status, ruleStatus);
    }

    return {
      status,
      matchedAllergens: [...matchedAllergens],
      matchedCustomRules,
      reasons,
      recognizedCount,
      totalCount: ingredients.length,
    };
  } catch {
    return emptyVerdict(); // defensive-by-default: malformed input never crashes the engine
  }
}

// Splits pasted label text into candidate ingredient phrases: comma/semicolon/
// period/colon/paren/newline-delimited chunks, plus their individual words and
// consecutive-word bigrams — so multi-word entries in the allergen map (e.g.
// "soy sauce", "peanut butter") still match even when the label runs them into
// a longer unpunctuated phrase such as "contains soy sauce and salt".
function candidatePhrases(text: string): string[] {
  const chunks = text.split(/[,;.:()\n\r]+/).map((c) => c.trim()).filter(Boolean);
  const out = new Set<string>();
  for (const chunk of chunks) {
    out.add(chunk);
    const words = chunk.split(/\s+/).filter(Boolean);
    for (const w of words) out.add(w);
    for (let i = 0; i < words.length - 1; i++) out.add(`${words[i]} ${words[i + 1]}`);
  }
  return [...out];
}

// Safety verdict for a pasted ingredient-label string. Runs the same two
// matching passes as verdictForRecipe (allergen map + custom rules) against
// tokenized words/phrases instead of a structured ingredient list.
// recognizedCount/totalCount aren't meaningful for free text (there's no
// discrete ingredient list to count coverage over) and are always 0. Never
// throws — empty/whitespace-only text returns a safe empty verdict.
export function checkLabelText(text: string, profile: ShieldProfile): ShieldVerdict {
  try {
    const trimmed = typeof text === "string" ? text.trim() : "";
    if (!trimmed) return emptyVerdict();

    const p = safeProfile(profile);
    const matchedAllergens = new Set<AllergenId>();
    const matchedCustomRules: CustomRule[] = [];
    const seenRules = new Set<string>();
    const reasons: string[] = [];
    let status: ShieldStatus = "safe";

    for (const phrase of candidatePhrases(trimmed)) {
      const mapResult = applyAllergenMap(phrase, p, matchedAllergens, reasons);
      status = worse(status, mapResult.status);
    }

    // Custom rules are plain substring matches, so running the pass once
    // against the whole text (raw + normalized) is equivalent to running it
    // per-token and avoids duplicate reason lines for a term that spans a
    // phrase boundary.
    const ruleStatus = applyCustomRules(trimmed, p.customRules, seenRules, matchedCustomRules, reasons);
    status = worse(status, ruleStatus);

    return {
      status,
      matchedAllergens: [...matchedAllergens],
      matchedCustomRules,
      reasons,
      recognizedCount: 0,
      totalCount: 0,
    };
  } catch {
    return emptyVerdict();
  }
}
