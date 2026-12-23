// Allergen Shield — rule engine. Pure domain logic: given a user's ShieldProfile
// (allergen avoid-list + per-allergen severities + free-text custom rules),
// decide whether a recipe or a pasted ingredient-label is safe/caution/avoid,
// and explain why. Composes on top of src/data/allergens.ts's ingredient →
// allergen map; never touches matcher.ts's scoring/ranking (see the design
// spec's "Non-goals" — Shield filters/annotates matcher output, it doesn't
// change how matching works). Pure module: no React, no platform/storage
// imports — same discipline as matcher.ts/combo.ts.
import { Recipe, Substitution } from "./types";
import { ALLERGEN_LABEL, MAX_TERM_WORDS, foldWords, lookupTerm } from "../data/allergens";

export type AllergenId = string; // e.g. "milk" | "egg" | "peanut" | ... (open set, see Non-goals)
export type Severity = "caution" | "avoid";

export interface CustomRule {
  term: string;              // free-text, matched case-insensitively as a substring (plurals folded)
  action: "warn" | "block";  // warn ~ caution severity, block ~ avoid severity
}

export interface ShieldProfile {
  avoid: AllergenId[];                                // allergens the user is avoiding
  severities: Partial<Record<AllergenId, Severity>>;  // per-allergen override; unset = "avoid" (strictest default)
  customRules: CustomRule[];
}

// "safe" means only "no known match". The UI must never word it as a guarantee.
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

// Substring match on the text as typed (whitespace collapsed, so a label that wraps
// mid-phrase still matches) or on its folded words ("egg yolks" matches "Egg yolk*").
function customRuleMatches(rule: CustomRule, collapsed: string, folded: string): boolean {
  const term = typeof rule?.term === "string" ? collapse(rule.term) : "";
  if (!term) return false;
  if (collapsed.includes(term)) return true;
  const foldedTerm = foldWords(term).join(" ");
  return foldedTerm !== "" && folded.includes(foldedTerm);
}

function collapse(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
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
  const collapsed = collapse(raw);
  const folded = foldWords(raw).join(" ");
  let worst: ShieldStatus = "safe";
  for (const rule of rules) {
    if (!rule || typeof rule.term !== "string") continue;
    if (!customRuleMatches(rule, collapsed, folded)) continue;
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

interface Hit { allergen: AllergenId; certain: boolean; phrase: string }

// Claims that make the next few words less certain, but never certain enough to
// clear them: "gluten-free" bread can hold wheat starch and "non-dairy" creamer casein.
const CLAIMS: Record<string, AllergenId[]> = {
  "gluten free": ["gluten"], "wheat free": ["gluten"],
  "dairy free": ["milk"], "milk free": ["milk"], "non dairy": ["milk"], nondairy: ["milk"],
  "egg free": ["egg"], eggless: ["egg"], "soy free": ["soy"], "nut free": ["tree-nut", "peanut"],
  vegan: ["milk", "egg", "fish", "shellfish"], "plant based": ["milk", "egg", "fish", "shellfish"],
};
const CLAIM_REACH = 3; // words

// "Egg free" clears egg, but "eggs free range" and "milk free from hormones" don't.
const notAClaim = (wordAfterFree: string | undefined) => ["range", "from", "of"].includes(wordAfterFree ?? "");

// Longest phrase first at each position, consuming the words it matched, so
// "peanut butter" is never also read as "butter".
function scanChunk(chunk: string, hits: Hit[]): boolean {
  const words = foldWords(chunk);
  let recognized = false;
  let claim: { allergens: AllergenId[]; until: number } | null = null;

  for (let i = 0; i < words.length; ) {
    const two = words.slice(i, i + 2).join(" ");
    const claimKey = CLAIMS[two] && !notAClaim(words[i + 2]) ? two : CLAIMS[words[i]] ? words[i] : null;
    let len = 0;
    let phrase = "";
    for (let n = Math.min(MAX_TERM_WORDS, words.length - i); n > 0 && !len; n--) {
      const candidate = words.slice(i, i + n).join(" ");
      if (lookupTerm(candidate)) { len = n; phrase = candidate; }
    }
    if (claimKey && len <= claimKey.split(" ").length) {
      i += claimKey.split(" ").length;
      claim = { allergens: CLAIMS[claimKey], until: i + CLAIM_REACH };
      continue;
    }
    if (!len) { i++; continue; }

    recognized = true;
    const end = i + len;
    if (words[end] === "free" && !notAClaim(words[end + 1])) { i = end + 1; continue; }

    const term = lookupTerm(phrase)!;
    for (const allergen of term.contains) {
      const doubted = claim !== null && i < claim.until && claim.allergens.includes(allergen);
      hits.push({ allergen, certain: !doubted, phrase });
    }
    for (const allergen of term.possible) hits.push({ allergen, certain: false, phrase });
    i = end;
  }
  return recognized;
}

// Phrases never cross punctuation that separates ingredients. A line break is
// ambiguous (a list, or a wrapped line), so both readings are scanned and any
// allergen either one finds counts.
function scan(text: string): { hits: Hit[]; recognized: boolean } {
  const hits: Hit[] = [];
  let recognized = false;
  const readings = /[\n\r]/.test(text) ? [text, text.replace(/[\n\r]+/g, " ")] : [text];
  for (const reading of readings) {
    for (const chunk of reading.split(/[,;.:()[\]{}/|•\n\r]+/)) {
      if (scanChunk(chunk, hits)) recognized = true;
    }
  }
  return { hits, recognized };
}

// Folds one ingredient's (or label's) hits into the shared accumulator. Each
// allergen gets one reason line; a certain hit replaces an earlier uncertain one.
function applyHits(hits: Hit[], profile: ShieldProfile, found: Map<AllergenId, Hit>): ShieldStatus {
  let status: ShieldStatus = "safe";
  for (const hit of hits) {
    const sev = effectiveSeverity(profile, hit.allergen);
    if (!sev) continue; // found, but not something this user is avoiding
    const prev = found.get(hit.allergen);
    if (!prev || (hit.certain && !prev.certain)) found.set(hit.allergen, hit);
    status = worse(status, hit.certain ? sev : "caution");
  }
  return status;
}

function hitReasons(found: Map<AllergenId, Hit>): string[] {
  return [...found.values()].map((h) => {
    const label = ALLERGEN_LABEL[h.allergen] ?? h.allergen;
    return h.certain
      ? `Contains ${h.phrase} (${label}, in your shield)`
      : `Has ${h.phrase}, which may contain ${label.toLowerCase()}. Check the label.`;
  });
}

// Safety verdict for one recipe against a shield profile. Never throws —
// malformed recipe/profile shapes degrade to a safe empty verdict.
export function verdictForRecipe(recipe: Recipe, profile: ShieldProfile): ShieldVerdict {
  try {
    const p = safeProfile(profile);
    const ingredients = Array.isArray(recipe?.ingredients) ? recipe.ingredients : [];

    const found = new Map<AllergenId, Hit>();
    const matchedCustomRules: CustomRule[] = [];
    const seenRules = new Set<string>();
    const reasons: string[] = [];
    let status: ShieldStatus = "safe";
    let recognizedCount = 0;

    for (const ing of ingredients) {
      const rawName = typeof ing?.name === "string" ? ing.name : "";
      if (!rawName.trim()) continue;

      const { hits, recognized } = scan(rawName);
      if (recognized) recognizedCount++;
      status = worse(status, applyHits(hits, p, found));

      const ruleStatus = applyCustomRules(rawName, p.customRules, seenRules, matchedCustomRules, reasons);
      status = worse(status, ruleStatus);
    }

    return {
      status,
      matchedAllergens: [...found.keys()],
      matchedCustomRules,
      reasons: [...hitReasons(found), ...reasons],
      recognizedCount,
      totalCount: ingredients.length,
    };
  } catch {
    return emptyVerdict(); // defensive-by-default: malformed input never crashes the engine
  }
}

// Safety verdict for a pasted ingredient-label string. Runs the same two
// matching passes as verdictForRecipe (allergen scan + custom rules) over the
// whole text instead of a structured ingredient list.
// recognizedCount/totalCount aren't meaningful for free text (there's no
// discrete ingredient list to count coverage over) and are always 0. Never
// throws — empty/whitespace-only text returns a safe empty verdict.
export function checkLabelText(text: string, profile: ShieldProfile): ShieldVerdict {
  try {
    const trimmed = typeof text === "string" ? text.trim() : "";
    if (!trimmed) return emptyVerdict();

    const p = safeProfile(profile);
    const found = new Map<AllergenId, Hit>();
    const matchedCustomRules: CustomRule[] = [];
    const seenRules = new Set<string>();
    const reasons: string[] = [];
    let status: ShieldStatus = applyHits(scan(trimmed).hits, p, found);

    // Custom rules are plain substring matches, so running the pass once
    // against the whole text (raw + normalized) is equivalent to running it
    // per-token and avoids duplicate reason lines for a term that spans a
    // phrase boundary.
    const ruleStatus = applyCustomRules(trimmed, p.customRules, seenRules, matchedCustomRules, reasons);
    status = worse(status, ruleStatus);

    return {
      status,
      matchedAllergens: [...found.keys()],
      matchedCustomRules,
      reasons: [...hitReasons(found), ...reasons],
      recognizedCount: 0,
      totalCount: 0,
    };
  } catch {
    return emptyVerdict();
  }
}

// Verdict for a kitchen swap: what you'd be adding, not what you'd be replacing.
// Ratios read "1 cup milk = 1 cup water + butter", so only the right side counts.
// Notes are advice ("creams like butter"), not ingredients, and aren't scanned.
export function verdictForSwap(swap: Substitution, profile: ShieldProfile): ShieldVerdict {
  const ratio = swap.ratio.includes("=") ? swap.ratio.slice(swap.ratio.indexOf("=") + 1) : swap.ratio;
  return checkLabelText(`${swap.sub}; ${ratio}`, profile);
}
