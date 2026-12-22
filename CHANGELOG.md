# Galley — Changelog

All notable changes to Galley. Screen previews (`Galley_Screen_Previews.pdf`) are
tied to this file: every preview page is version-stamped, and each release's visible
changes are annotated in the previews with arrows/badges mapped to the entry below.

The format follows Keep-a-Changelog; this project uses semantic-ish versioning while pre-1.0.

---

## [0.6.0] — 2026-12-17  *(current)*

"Premium motion" release: a new design system, 120 Hz-ready motion, responsive layouts for tablets/landscape, and fixes for taps that silently did nothing.
Verified in-repo: **`tsc --noEmit` 0 errors · engine 101/101 tests · Metro bundles OK for Android and iOS (`expo export`).** Not yet checked on a physical device.

### Fixed — installs and builds (2026-12-18)
- **`npm ci` failed** because `package-lock.json` was out of sync with `package.json` (it was missing peer dependencies npm now installs, such as `react-dom`). EAS Build and any clean install use `npm ci`, so builds could not start. Lockfile regenerated; `npm ci` now succeeds from scratch.
- **Peer-dependency conflict**: expo-router pulled in `react-dom@19.3.1`, which needs a newer React than SDK 56 ships. `react-dom` is now pinned to `19.2.3` to match `react`.
- **Wrong native module version**: `react-native-gesture-handler@3.5.1` was being installed through expo-router's drawer dependency, but SDK 56 expects `~2.31.1`. Pinned to the SDK version so development builds link the right native code.
- `expo` bumped to the latest SDK 56 patch (`~56.0.24`) instead of a bare `"56"` range.
- **Upgraded to Expo SDK 57** (`expo` ~57.0.34, React Native 0.86.3, Reanimated 4.5.1, Worklets 0.10.1, Gesture Handler ~2.32.0, Screens ~4.26.0, expo-router ~57.0.32, every `expo-*` module on its SDK 57 version). Fixes the **Hermes V1 memory regression** that `expo-doctor` flagged on SDK 56. RN 0.86 has no breaking changes from 0.85; no app code changes were needed.
- Note: an SDK 57 Expo Go may not be in the app stores; use a development build (`RUN-DEVBUILD.bat`, EAS `development` profile) to run on a phone.

### Fixed — broken taps (the big one)
- **Chips wrapped in a Pressable swallowed every tap.** `Chip` always rendered its own `Pressable`, which became the touch responder, so the parent's `onPress` never fired. Affected: Cook diet/time/method filters, Pantry unit picker, Plan nights, Kitchen Ripe/Swap switch, Tare **Add**, Tare shopping-list chips, Pantry tap-to-remove, **Allergen Shield avoid/caution/warn/block toggles**, Add-recipe method chips and post-cook photo buttons. `Chip` now takes `onPress`/`selected` itself and renders a plain view when it isn't interactive.
- **First tap with the keyboard open only dismissed the keyboard** (Pantry Add, Tare Add). Screens now use `keyboardShouldPersistTaps="handled"`.
- **"I made this" ran a state update inside another state updater** (impure; can double-run in StrictMode). Rewritten to snapshot + consume once.
- **Plan's saved nights could overwrite a choice made before storage finished loading**; load errors are now caught.
- Post-cook photo buttons keep their busy guard after the Chip change.

### Added — design system (`src/theme/*`, `src/components/ui.tsx`)
- **Motion tokens** (`theme/motion.ts`): spring presets, staggered list entrances, hero zoom, chip pop-in/out, spring layout transitions. All run on the UI thread via Reanimated worklets and honour the OS **Reduce Motion** setting.
- **120 Hz on ProMotion iPhones**: `CADisableMinimumFrameDurationOnPhone` enabled in `app.json` (Android already follows the panel's refresh rate).
- **Vibrant brand palette**: ember / sunrise / herb gradients (`experimental_backgroundImage`), translucent washes that work in light and dark, layered warm shadows and an accent glow. Tab bar tinted with the brand accent and minimises on scroll (iOS 26).
- **New components**: `PressableScale` (spring press), `HeroCard`, `Segmented` (sliding thumb), `Stepper` (accessible adjustable), `Screen`, `Columns`, `Grid`, `SectionLabel`, `LinkText`, `SecondaryButton`, `Skeleton`/`SkeletonCard`, `EmptyState`, plus a central `haptics` helper.

### Changed — responsive layouts (`theme/layout.ts`)
- Breakpoints: compact < 600 dp, medium 600–1023, expanded ≥ 1024. Content is a centred readable column (640 / 760 / 1180 max) with gutters per breakpoint.
- **Rotation unlocked** (`orientation: "default"`): `supportsTablet` was on but the app was portrait-locked.
- Cook, Pantry and Tare go two-column on tablets/landscape; Plan nights, Ripe guide and "one item away" cards flow into a 2–3 column grid.

### Changed — screens
- **Cook**: gradient hero card with the recipe title, shield badge and meta pills; ingredients and numbered steps stagger in; ingredients/steps side by side on wide screens; a 🎲 Spin button that spring-rotates; time filter is now a segmented control; filter count + Reset; skeleton loading; real empty states with a "Go to Pantry" action.
- **Pantry**: "Use soon" panel sorts expiring items first; chips animate in/out; quantities show on chips; Add is disabled until there's text.
- **Plan**: segmented nights; numbered night badges; "Use it all" as a herb hero card; shopping gaps as chips with an "added" confirmation.
- **Tare**: gradient running-total hero; **remove a cart line by tapping it**; "Start over"; remembers last price per store and offers it as the placeholder; price memory lookup is debounced.
- **Kitchen**: segmented Ripe/Swap; empty state for unknown produce; cards stagger in a grid.
- **Cook Mode**: spring progress bar, steps slide in from the direction you're moving, larger type on tablets, a glowing pulsing timer pill and a herb-green "Done".
- **Allergen Shield**: allergen cards in a responsive grid that tint when active; Caution/Avoid and Warn/Block are segmented controls; removable custom rules have proper screen-reader labels.
- **Cook History**: photo-or-placeholder cards in a 2-column grid with a staggered entrance, skeleton loading and a real empty state.
- Add recipe, post-cook and label check use the shared `Screen` (responsive width, keyboard-safe taps).

### Fixed — Cook Mode timer
- The step countdown decremented once per JS interval, so it **froze while the phone was locked or the app was in the background** and fell behind real time. It now counts down to an absolute end time and stays accurate; pause/resume keeps the remaining time.

---

## [0.5.0] — 2026-06-26

Gap-closing / hardening release. Everything below was verified in-repo:
**`tsc --noEmit` 0 errors · `expo-doctor` 21/21 · Metro bundle OK (1,514 modules) · engine 56/56 tests.**

### Verification (the big one)
- **Dependencies declared & installed** at SDK-56-correct versions (react, react-native, reanimated, worklets, expo-router, expo-camera, expo-haptics, expo-sqlite, safe-area-context, screens). The app no longer relies on an undocumented install step.
- **Full TypeScript typecheck passes** across every route, provider, and the engine.
- **`app.json` schema fixed**: removed invalid top-level `newArchEnabled` and `splash`, and removed `expo-status-bar` from the config-plugins list.

### Closed gaps
- **Recipe library 6 → 51** original recipes across pasta, rice/grains, eggs/breakfast, soups, curries, stir-fries, sheet-pan, salads, sandwiches, and snacks (own-worded steps; tags + cooking methods on every recipe).
- **Pantry quantity/unit entry** — optional qty + unit (count/g/ml/cup/tbsp) when adding, so "I made this" decrements correctly and scale-to-fit has data.
- **"I made this" undo** — the pre-cook pantry is snapshotted; Cook shows an Undo affordance.
- **"Use it all" surfaced** on Plan (the `combo.ts` engine now has a UI: shows the 2–3 recipes that clear the most fridge + how many items are left).
- **Barcode → product name** via Open Food Facts (open data) with a 4s timeout; offline or not-found falls back to a renameable placeholder (offline-first preserved).
- **Plan persistence** — chosen number of nights is saved/restored (`PlanSettings`); the dead `loadPlan`/`savePlan` stubs are gone.
- **Ingredient parser** handles fractions ("1/2", "1 1/2", "½"); used by add-your-own-recipe.
- **Sheet/modal presentation moved into layouts** (`new-recipe` form sheet, `scan` modal) instead of in-component.
- **Shopping list de-dupes by normalized name** ("tomato" == "tomatoes").

---

## [0.4.0] — 2026-06-26

A big functional release that deepens the core loop (fridge → what to cook) without
leaving it. Five tools now (added **Plan**). Engine fully unit-tested: **44/44 pass.**

### Added — sharpen the core loop
- **"I made this"** on Cook → deducts the recipe's ingredients from the Pantry (`domain/consume.ts`), so the next suggestion reflects reality. Staples/optionals are never consumed; quantified items decrement, others are marked used.
- **Diet / time / cooking-method filters** on Cook (`RecipeFilter` + `applyFilters`). Methods: stove · oven · air-fryer · microwave · toaster-oven · no-cook (recipes carry a `method[]`).
- **Scale-to-fit servings** on the Cook result (stepper → `scaleRecipe`).
- **Auto expiry dates**: adding a perishable auto-fills `perishable`+`expiresAt` from a shelf-life table (`domain/shelflife.ts`, seeded from the produce guide), so "use what's expiring" actually has data. Pantry chips show days-left and flag soon-to-expire.

### Added — inputs & depth
- **Barcode scan** to add items (`app/(pantry)/scan.tsx`, `expo-camera`) with a type-it-by-hand fallback (offline-first: no product DB, scanned code becomes a renameable placeholder).
- **Add your own recipes** (`app/(cook)/new-recipe.tsx` + `recipes-provider`): user recipes persist and merge into the matcher pool.
- **Plan** tab (`app/(plan)/`): builds a few nights from current stock (`domain/plan.ts`), consuming as it goes so nights don't double-count, and collects everything you're short on into one shopping list.
- **"Use it all"** combo engine (`domain/combo.ts`): greedy max-coverage pick of 2–3 recipes that together clear the most of your fridge. *(engine shipped; surfaced in UI next.)*

### Added — the "no-teases" call (your choice)
- **Opt-in "you're one item away"** section on Cook (`almostMakeable` + `missingFrom`). Hidden by default; expanding it lets you push the missing items to a **shared shopping list** (`shopping-provider`) that shows up in **Tare** to check off while you shop. The main suggestion stays purely fully-makeable.

### Build
- New tab → **five tools**: Cook · Pantry · Plan · Tare · Kitchen.
- `expo-camera` added to `app.json` plugins (works in Expo Go; the camera needs a real device).

---

## [0.3.0] — 2026-06-26

Scope change: Galley is now a **food-only** kitchen companion. The alcohol tool was removed.

### Removed
- **Pour** tool (cocktail/bar matcher) and its tab — `app/(pour)/` deleted, the `(pour)` `NativeTabs.Trigger` removed, and the `wineglass`/`wine_bar` icons dropped. Galley now ships **four tools** (Cook · Pantry · Tare · Kitchen).
- Cocktail seed data (`COCKTAILS`) and the `Cocktail` type alias.

### Changed
- **Data split:** the produce-ripeness guide (`PRODUCE`, used by Kitchen ▸ Ripe) was moved out of the old `data/cocktails.ts` into its own `data/produce.ts`, so removing the alcohol data didn't touch Kitchen.
- Pantry copy updated ("Everything Cook reads from").
- Tests: the cocktail/bar matcher assertions were replaced with food/normalize assertions; the shared matcher is unchanged. **24/24 pass.**

> The Pour concept (idea #114) is **retained in the product backlog** (`App_Portfolio.md`) as a standalone future app — it was removed from Galley, not discarded.

---

## [0.2.0] — 2026-06-26

UI rebuilt to current Expo conventions. The domain engine was untouched (still 24/24 tests).

### Changed (visible)
- **Navigation:** JS tab bar → **NativeTabs** (`expo-router/unstable-native-tabs`) with platform-native icons (iOS **SF Symbols**, Android **Material Symbols**).
- **Titles:** in-page `<H1>` text → **native stack large titles** (iOS large title; Android Material large title).
- **Color:** hardcoded hex → **semantic `Color` API** that auto-adapts to light/dark and accessibility (brand accent `#C2562B` stays fixed).

### Changed (under the hood)
- **Persistence:** `@react-native-async-storage/async-storage` (a removed module) → **`expo-sqlite/kv-store`** (SQLite-backed, no native build step).
- **Context:** `useContext` → **`React.use`**.
- **Platform check:** `Platform.OS` → **`process.env.EXPO_OS`**.
- **Motion/feel:** Reanimated entering/layout animations; iOS haptics; `tabular-nums`; `borderCurve: continuous`.

### Build / runtime
- Pinned to **Expo SDK 56**; `package.json` lists only `expo:"56"` and lets `expo install` resolve the rest.
- EAS profiles added (development / preview / production).

---

## [0.1.0] — initial build

### Added
- Five tools sharing one **Pantry**: **Cook** (Leftover-Roulette matcher), **Pour** (bar matcher), **Pantry** (source of truth), **Tare** (live cart total + price memory), **Kitchen** (Ripe + Swap).
- **Pure-TypeScript domain engine** (matcher / normalize / convert / swap), unit-tested in isolation (24/24).
- Seed data: 6 recipes, 4 cocktails.
- JS tab bar, in-page titles, `AsyncStorage` persistence.

---

## [Unreleased / Planned]

> These are **not built yet**. When each ships, this entry moves up to a numbered
> release and the previews are regenerated with annotated before/after callouts.

### [0.6.0] — planned
- **Two-pane unfolded layout for Galaxy Z Fold 5 (7.6″ inner):** master/detail (list on the left, detail on the right) instead of the current single column stretched to fill the width.
- **Surface "use it all"** combo in the UI (the engine already ships in 0.4.0).
- **Expanded substitution table** in Swap (the curated table is the product's moat).
- **Pantry expiry editing UI** (auto-expiry ships in 0.4.0; manual override/edit is next).
- **Barcode → product lookup** (0.4.0 adds the scan + manual fallback; an offline name map would turn codes into real item names).
