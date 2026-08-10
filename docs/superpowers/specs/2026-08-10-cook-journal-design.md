# Cook Mode + Cook Journal — Round 2 design

**Status:** approved by user 2026-08-10, pending spec review
**Author:** Claude Code (this session)
**Repo:** CosmicGrub/The-Galley · codebase: Expo/React Native app at `C:\Users\User\Galley`
**Precedent:** Round 1 (Allergen Shield), shipped in commit `86f98b9`, spec at
`docs/superpowers/specs/2026-08-09-allergen-shield-design.md` — same
domain/storage/provider/UI layering, same defensive-by-default discipline.

## Context

The reference HTML/WebView app (not the codebase this project is built on —
see Round 1's spec for that distinction) has a full post-cook flow the
canonical Expo app lacks entirely: a step-by-step Cook Mode with optional
per-step timers, an optional plate photo, a 1-5 "how difficult was it"
rating with notes, and a History screen listing everything ever cooked. The
canonical app's only equivalent today is an instant "I made this" button
(`app/(cook)/index.tsx`) that calls `pantry-provider`'s `made(recipe)` —
deducts pantry ingredients, nothing else.

User-confirmed decisions from brainstorming (do not re-litigate):

1. **Additive, not a replacement.** The existing instant "I made this" button
   keeps working exactly as it does today. A new, separate "Start Cooking"
   entry point adds the guided step-by-step flow. Both converge on the same
   journal-logging call (see "Data flow").
2. **Rating framing is a faithful port.** 1-5 stars mean difficulty (1 =
   easy, 5 = challenging), matching the reference app exactly — this round
   ports proven features, it doesn't redesign them.

## Goals

- A step-by-step Cook Mode screen: one step at a time, Back/Next, an
  optional per-step timer when the step text contains a parseable duration.
- After finishing (from either the instant button or Cook Mode's last step):
  an optional plate photo, an optional 1-5 difficulty rating + notes, then a
  journal entry is recorded. Every sub-step is skippable — logging a cook
  must never be blocked by any of this.
- A History screen: every recipe ever cooked, most-recent first, cook count,
  up to 3 recent dates, latest rating + notes, a photo thumbnail when available.

## Non-goals (Round 2)

- Guest hosting, menu builder, vision/OCR pantry import, reminders — unchanged
  from the original scope list, separate future rounds.
- Any change to how/when pantry gets deducted. `made(recipe)` from
  `pantry-provider` is called by both the instant button and Cook Mode's
  final step, exactly as it already is today — journal logging is a new,
  additive concern, not a replacement for or gate on pantry consumption. (The
  reference app decouples these via an `autoConsume` toggle; this app has no
  such toggle today and this round doesn't introduce one — pantry deduction
  on "made" stays unconditional, as it already is.)
- Reproducing the reference app's step-timer parsing exactly. That logic
  lives inside its bundled/minified engine blob, out of inspection reach (as
  already established in Round 1's spec for the ingredient-allergen
  taxonomy). **Decision:** a new, independent regex-based duration parser
  (see "Domain: step timers" below) — good enough to catch the common
  phrasings in this app's own 51-recipe step text, not a port of unseen logic.

## Data model

New file `src/domain/cookjournal.ts` (pure, no React/platform deps, same
discipline as `matcher.ts`/`combo.ts`):

```ts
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

export function makeEntry(
  recipeId: string,
  recipeTitle: string,
  extra?: { photoUri?: string; rating?: number; notes?: string }
): JournalEntry;

export function addEntry(journal: CookJournal, entry: JournalEntry): CookJournal;
export function entriesFor(journal: CookJournal, recipeId: string): JournalEntry[]; // most-recent-first
export function timesCooked(journal: CookJournal, recipeId: string): number;
export function lastCookedAt(journal: CookJournal, recipeId: string): number | undefined;
export function allCookedRecipeIds(journal: CookJournal): string[]; // for History's row list, most-recent-first by lastCookedAt
```

All functions are pure, defensive against a malformed/empty `CookJournal`
(missing `entries` degrades to `[]`, never throws), matching `shield.ts`'s
`safeProfile()`-style guarding from Round 1.

## Domain: step timers

Also in `cookjournal.ts` (small enough not to warrant its own file; revisit
if it grows):

```ts
export function parseStepTimer(stepText: string): number | null; // seconds, or null if no duration found
```

Matches phrasings like `"simmer for 10 minutes"`, `"bake 1 hour"`, `"rest 30
sec"`, `"2-3 minutes"` (takes the first/lower number in a range), case-
insensitive, recognizing `hour(s)/hr(s)`, `minute(s)/min(s)`, `second(s)/sec(s)`.
Returns `null` (no timer shown, not an error) on anything unparseable — this
must never throw, mirroring `parseQuantity`'s null-on-failure contract in
`domain/parse.ts`. Out of scope: compound durations ("1 hour 30 minutes") —
first match wins, good enough for this recipe set's actual step text.

## Photo storage

`expo-image-picker` (new dependency — not currently installed) presents the
OS picker (camera or library, matching the reference app's `capture`
attribute behavior) and returns a local URI. `expo-file-system` (already
present transitively via the `expo` package, but gets an explicit direct
dependency added here since it's imported directly in source, matching how
every other native module in this project is declared) copies that file into
`FileSystem.documentDirectory + "plate-photos/"` under a generated filename,
and only that stable `file://` URI is stored on the `JournalEntry`.

**Why not base64-in-storage** (like the reference app): its own prior
security audit (Round 1's context) specifically flagged base64 photos in
`localStorage` as a `QuotaExceededError` risk on photo-heavy state. Storing
photos as files and persisting only a URI sidesteps that same failure mode
here — proactive, not a fix to anything broken in this codebase, same spirit
as Round 1 guarding the new storage code without retrofitting older loaders.

Both dependencies get added via `npx expo install expo-image-picker
expo-file-system` (not a manual `package.json` edit) so their versions are
resolved correctly against the installed Expo SDK, per this project's own
stated convention (`README.md`'s "aligns every native dep" note).

`app.json`'s `plugins` array gains an `expo-image-picker` entry with custom
`cameraPermission`/`photosPermission` messages, following the exact pattern
already used for `expo-camera`'s `cameraPermission` message.

## Persistence

`src/store/storage.ts` gains, following the exact pattern Round 1 established
for new (not retrofitted) loaders:

```ts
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
    return DEFAULT_JOURNAL;
  }
}
export async function saveCookJournal(journal: CookJournal): Promise<void> {
  await Storage.setItem(K_JOURNAL, JSON.stringify(journal));
}
```

## Provider

`src/components/journal-provider.tsx`, matching `pantry-provider.tsx`'s shape:

```ts
interface Ctx {
  journal: CookJournal;
  ready: boolean;
  logCook: (recipe: Recipe, extra?: { photoUri?: string; rating?: number; notes?: string }) => void;
  entriesFor: (recipeId: string) => JournalEntry[];
  timesCooked: (recipeId: string) => number;
}
```

`logCook` does NOT call `pantry-provider`'s `made()` itself — the two screens
that call `logCook` (instant button, Cook Mode's final step) already call
`made()` separately, exactly as the instant button already does today. This
keeps `journal-provider` single-purpose (logging) and avoids a provider
reaching into another provider's concern. Wired into `app/_layout.tsx` as a
fifth provider, alongside the existing four.

## UI

- **Cook Mode** — `app/(cook)/cook-mode.tsx`, a full-screen modal route
  (`presentation: "fullScreenModal"` — this flow deserves more presence than
  the `"modal"` sheets Round 1 used for Shield's settings screens, matching
  the reference app's own full-takeover cook-mode UI) reached from a new
  "Start Cooking" button next to the existing "✓ I made this" button on
  Cook's recipe card. One step at a time (index state, Back/Next), a timer
  chip (Start/Stop) when `parseStepTimer(step)` returns non-null, ending in
  "Done" on the last step.
- **Post-cook flow** — after Cook Mode's "Done" or the instant "I made this"
  tap, a lightweight bottom-sheet-style flow (same self-contained RN `Modal`
  pattern `ShieldBadge` already established in `app/(cook)/index.tsx` for
  Round 1 — no new dependency for this): optional photo step, optional
  rating+notes step, each with a visible Skip. Ends by calling `logCook(...)`
  (and `made(recipe)` if not already called) and closing.
- **History** — `app/(cook)/history.tsx`, a modal route reached via a header
  button on Cook (mirroring Shield's Pantry-header entry point from Round 1).
  Lists `allCookedRecipeIds` most-recent-first: title, cook count, up to 3
  recent dates, latest rating (stars) + notes, and a photo thumbnail (falls
  back to a plain placeholder when the latest entry has none).

## Data flow

Both logging paths (instant button, Cook Mode) converge on the same
`logCook(...)` call — one code path, two entry points, so the two flows can't
drift apart in what a journal entry actually contains.

## Error handling

- `parseStepTimer` never throws; unparseable text just means no timer shown.
- Photo capture/copy failures (permission denied, disk full, user cancels the
  picker) degrade to "no photo" and never block finishing the log — matches
  the reference app's "totally optional" framing.
- `loadCookJournal` on corrupt/incompatible stored data returns the default
  empty journal instead of throwing, same as Round 1's `loadShieldProfile`.

## Testing

New assertions appended to `test/engine.test.ts`:

- `parseStepTimer` across several real phrasings pulled from the actual
  recipe data in `src/data/recipes.ts` (not invented examples) plus at least
  one deliberately unparseable string (`"stir well"` → `null`).
- `addEntry`/`entriesFor`/`timesCooked`/`lastCookedAt`/`allCookedRecipeIds`
  bookkeeping across multiple entries for the same and different recipes.
- `loadCookJournal` corrupt-JSON / non-object / missing-`entries` fallback.
  Per Round 1's documented environment constraint (`expo-sqlite` transitively
  pulls in Flow syntax `tsx`'s esbuild transform can't parse), this re-derives
  the parse-with-fallback logic inline rather than importing the real
  `storage.ts` function directly — same workaround, same rationale, already
  written up in `VERIFIED.txt`.

Before this round is done: re-run `npx tsc --noEmit`, `npx expo-doctor`, the
full engine suite, and update `VERIFIED.txt`.

## Open questions

None outstanding. The two decisions genuinely requiring user input (additive
vs. replacing "I made this"; difficulty vs. enjoyment rating) were resolved
during brainstorming, not left as TODOs. The remaining implementation calls
(photo storage as files not base64, a new independent timer parser, Cook
Mode as a full-screen modal vs. a sheet) are made above with stated rationale.
