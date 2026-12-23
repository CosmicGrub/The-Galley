// Cook Journal — records of what's actually been cooked (Round 2). Pure domain
// logic: a log of JournalEntry rows plus lookups History/Cook Mode need over
// them, and a small independent step-timer parser for Cook Mode's per-step
// timer chip. No React, no platform/storage imports — same discipline as
// matcher.ts/shield.ts. See docs/superpowers/specs/2026-08-10-cook-journal-design.md
// ("Data model", "Domain: step timers").

import { QTY_PATTERN, parseQuantity } from "./parse";
export interface JournalEntry {
  id: string;            // unique per log event, not per recipe
  recipeId: string;
  recipeTitle: string;   // captured at log time — survives a recipe being edited/removed later
  cookedAt: number;      // epoch ms
  photoUri?: string;     // file:// URI into the app's document directory, never a data: blob
  rating?: number;       // 1-5, difficulty (1 = easy, 5 = challenging); absent = skipped
  notes?: string;
}

export interface CookJournal {
  entries: JournalEntry[];
}

// Defensive normalization: a CookJournal that's missing/malformed `entries`
// (e.g. `{}`, or corrupt data mid-load) never crashes the module — it
// degrades to "nothing logged yet" instead of throwing. Individual entries
// that don't look like a JournalEntry (corrupt storage, a stray shape) are
// dropped rather than risking a throw further down when their fields are read.
function isValidEntry(e: unknown): e is JournalEntry {
  if (!e || typeof e !== "object") return false;
  const entry = e as JournalEntry;
  return (
    typeof entry.id === "string" &&
    typeof entry.recipeId === "string" &&
    typeof entry.recipeTitle === "string" &&
    typeof entry.cookedAt === "number"
  );
}

function safeEntries(journal: CookJournal | null | undefined): JournalEntry[] {
  if (!journal || typeof journal !== "object" || !Array.isArray(journal.entries)) return [];
  return journal.entries.filter(isValidEntry);
}

// Unique-per-log-event id. Not tied to the recipe (a recipe can be cooked,
// and therefore logged, many times). Mirrors the Date.now().toString(36) id
// convention already used for user recipes (app/(cook)/new-recipe.tsx), with
// a random suffix so two entries logged within the same millisecond still
// get distinct ids.
function makeEntryId(): string {
  return `cook-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function clampRating(rating: unknown): number | undefined {
  if (typeof rating !== "number" || !Number.isFinite(rating)) return undefined;
  const rounded = Math.round(rating);
  return Math.min(5, Math.max(1, rounded));
}

// Builds one JournalEntry for a just-finished cook. `extra` is entirely
// optional — every sub-step of the post-cook flow (photo, rating, notes) is
// skippable, so all three fields may be absent.
export function makeEntry(
  recipeId: string,
  recipeTitle: string,
  extra?: { photoUri?: string; rating?: number; notes?: string }
): JournalEntry {
  const entry: JournalEntry = {
    id: makeEntryId(),
    recipeId: typeof recipeId === "string" ? recipeId : "",
    recipeTitle: typeof recipeTitle === "string" ? recipeTitle : "",
    cookedAt: Date.now(),
  };

  const photoUri = typeof extra?.photoUri === "string" ? extra.photoUri.trim() : "";
  if (photoUri) entry.photoUri = photoUri;

  const rating = clampRating(extra?.rating);
  if (rating !== undefined) entry.rating = rating;

  const notes = typeof extra?.notes === "string" ? extra.notes.trim() : "";
  if (notes) entry.notes = notes;

  return entry;
}

// Pure append — returns a new CookJournal, never mutates `journal`. A
// malformed `entry` (or malformed `journal`) is never thrown on: the entry is
// silently skipped and the (defensively-cleaned) journal is returned as-is.
export function addEntry(journal: CookJournal, entry: JournalEntry): CookJournal {
  const entries = safeEntries(journal);
  return isValidEntry(entry) ? { entries: [...entries, entry] } : { entries };
}

// Most-recent-first: every entry logged for one recipe.
export function entriesFor(journal: CookJournal, recipeId: string): JournalEntry[] {
  const id = typeof recipeId === "string" ? recipeId : "";
  return safeEntries(journal)
    .filter((e) => e.recipeId === id)
    .sort((a, b) => b.cookedAt - a.cookedAt);
}

export function timesCooked(journal: CookJournal, recipeId: string): number {
  return entriesFor(journal, recipeId).length;
}

// undefined when the recipe has never been logged.
export function lastCookedAt(journal: CookJournal, recipeId: string): number | undefined {
  const entries = entriesFor(journal, recipeId);
  return entries.length ? entries[0].cookedAt : undefined;
}

// For History's row list: every recipeId that's been cooked at least once,
// most-recent-first by that recipe's own lastCookedAt.
export function allCookedRecipeIds(journal: CookJournal): string[] {
  const latest = new Map<string, number>();
  for (const e of safeEntries(journal)) {
    const prev = latest.get(e.recipeId);
    if (prev === undefined || e.cookedAt > prev) latest.set(e.recipeId, e.cookedAt);
  }
  return [...latest.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([recipeId]) => recipeId);
}

// --- Step timers -----------------------------------------------------------
//
// Matches a duration phrase anywhere in a step's text — "simmer for 10
// minutes", "bake 1 hour", "rest 30 sec", "3-4 minutes" (a hyphenated range
// takes the first/lower number) — case-insensitively, recognizing
// hour(s)/hr(s), minute(s)/min(s), second(s)/sec(s). Grounded in this app's
// own step text (src/data/recipes.ts): "simmer 10/15/20 minutes", "3-4
// minutes", "about 90 seconds" all match; "Cool a minute before eating." has
// no digit and correctly does not. Out of scope (per the design spec):
// compound durations like "1 hour 30 minutes" — first match wins.
const DURATION_UNIT_SECONDS: Record<string, number> = {
  hour: 3600, hours: 3600, hr: 3600, hrs: 3600,
  minute: 60, minutes: 60, min: 60, mins: 60,
  second: 1, seconds: 1, sec: 1, secs: 1,
};

const DURATION_RE = new RegExp(
  `(${QTY_PATTERN})(?:\\s*(?:[-–—]|to)\\s*${QTY_PATTERN})?[\\s-]*(hours?|hrs?|minutes?|mins?|seconds?|secs?)\\b`, "i",
);

// Seconds, or null when no duration phrase is found. Never throws —
// unparseable/non-string input just means no timer chip shows, mirroring
// parseQuantity's null-on-failure contract in domain/parse.ts.
export function parseStepTimer(stepText: string): number | null {
  if (typeof stepText !== "string") return null;
  const m = stepText.match(DURATION_RE);
  if (!m) return null;

  const value = parseQuantity(m[1]);
  if (value == null) return null;

  const multiplier = DURATION_UNIT_SECONDS[m[2].toLowerCase()];
  if (!multiplier) return null;

  const seconds = Math.round(value * multiplier);
  return seconds > 0 ? seconds : null;
}
