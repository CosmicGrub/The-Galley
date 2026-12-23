# Galley — Changelog

All notable changes to Galley. Screen previews (`Galley_Screen_Previews.pdf`) are
tied to this file: every preview page is version-stamped, and each release's visible
changes are annotated in the previews with arrows/badges mapped to the entry below.

The format follows Keep-a-Changelog; this project uses semantic-ish versioning while pre-1.0.

---

## [Unreleased]

### Fixed
- **Android header overlap:** on every tab, the first content slid under the transparent header and status bar. Android now gets the solid, compact header the web build already uses; iOS keeps its native large titles.

### Fixed: allergen safety
- **Allergen Shield missed most real labels.** "Contains: Wheat", "soy lecithin", "whey", "almonds", "prawns", "whole milk" and "MILK*" were all shown as Safe. The detector now knows several hundred ingredient names and reads through punctuation, plurals, accents and line breaks, while still telling peanut butter from butter and rice flour from flour.
- **Nothing is called "Safe" any more.** The result is now "No match" with a reminder to check the label. Ingredients that depend on the brand (noodles, tortillas, oats, chocolate, "gluten-free" and "vegan" versions) say "Check first".
- **Plan, "Use it all" and Kitchen Swap ignored your shield.** They now hide what you avoid and flag what to check, like Cook.
- If your shield can't be loaded, Galley says so and flags everything instead of passing it. Label Check won't run against an empty shield.
- Custom rules match singular and plural, and text that wraps onto a new line.

### Fixed: your data
- Changes made before saved data finished loading could overwrite it. They now wait. If saved data can't be read, Galley never writes over it and shows a notice.
- Web app: reconnects to storage after iOS drops the connection, and two open tabs no longer overwrite each other.
- Undo after "I made this" no longer throws away pantry changes made since.
- Cooking a scaled recipe deducts the scaled amounts. An ingredient listed twice is deducted twice.

### Fixed: cooking and pantry
- Step timers keep running when you move to another step, and vibrate (plus beep in the web app) when done. The screen stays on in Cook Mode. The alert needs Galley open on screen.
- "1 1/2 cups milk", "500ml milk" and "2 cups of milk" are read correctly, as are "1/2 hour" and "1½ hours" timers.
- Expired food is labelled "expired" and no longer pushed as "use this first".
- "Chickpeas", "garbanzo beans" and "tinned tomatoes" match their other names.
- Close and Save work after reloading the web app on a Cook sub-screen, and a double tap no longer saves a recipe twice.
- When camera access is blocked, Scan says so and opens Settings.

### Fixed: builds
- Release tags must match the app version and be signed with Galley's own key; before, a tag could publish an APK signed with a public debug key. The docs now describe that key correctly.
- The workflow runs with read-only access except where it publishes, and the release action is pinned.
- `.easignore` keeps signing keys and `secrets/` out of cloud builds. The web app never precaches stale files. `serve-dist` only answers this computer and returns 404 for missing files. `BUILD-APP.bat` stops when a step fails.

---

## [0.8.0] — 2026-12-19  *(current)*

"Everywhere" release: Galley now ships to **Android, iOS, Windows and Linux** from one codebase. Android gets a sideloadable **APK** built by GitHub Actions; iOS, Windows and Linux get an installable, fully **offline PWA** (Add to Home Screen on iPhone/iPad until a native build can be sideloaded; Install from Edge/Chrome on Windows and Linux). Full guide: `docs/PLATFORMS.md`.
Verified in-repo: **`tsc --noEmit` 0 errors · engine 156/156 tests · Metro bundles OK for Android, iOS and web · PWA checked in Chromium at desktop width and at the Galaxy Z Fold 5 (cover 344, inner 690/829 dp) and iPhone 17 Pro Max (440 × 956 pt, both orientations) screen sizes: every tab renders with nothing off-screen, pantry data survives a reload, the service worker installs and the app reloads with the network off · benchmarks in `docs/DEVICE_TEST_PLAN.md`.** **The release APK builds green in GitHub Actions** (PR #4, 13 min; the android job uses the runner's JDK 17 + Android SDK and reports any prebuild/Gradle error as a check annotation). Not yet checked on a physical device or in iOS Safari.

### Added — Android APK (sideload)
- `.github/workflows/build-apps.yml` ("Build apps"): on every push to `main`, every PR and every `v*` tag it typechecks, runs the tests, then builds a **release APK** (`expo prebuild` + Gradle; arm64-v8a, armeabi-v7a, x86_64; API 36) and uploads it as `galley-android-apk`. Tags also attach the APK and a PWA zip to a GitHub Release.
- Stable signing: with the `ANDROID_KEYSTORE_BASE64` / `ANDROID_KEYSTORE_PASSWORD` / `ANDROID_KEY_ALIAS` / `ANDROID_KEY_PASSWORD` secrets set, every APK is zipaligned and signed with the same key, so updates install over the top and keep your data. Without them the build still succeeds (debug-signed) and warns.
- Local builds: `npm run build:apk` (Windows/Linux/macOS, needs JDK 17 + Android SDK) and `./galley.sh apk`. `eas.json` preview (internal APK) profile matches.
- Real app icon for the first time: `assets/icon.png` and an Android adaptive icon (steaming pot on the ember gradient), generated by `scripts/make-icons.js`.

### Added — installable PWA for iOS, Windows and Linux
- `npm run build:web` exports the web app and runs `scripts/pwa-postexport.mjs`: web app manifest, iOS home-screen tags and `apple-touch-icon`, maskable icons, a **service worker that precaches the whole app** (content-hash versioned; new deploys replace the cache), `404.html` deep-link fallback, and `EXPO_BASE_URL` sub-path support for GitHub Pages.
- GitHub Actions deploys `main` to **GitHub Pages** (turn on *Settings ▸ Pages ▸ Source: GitHub Actions*) and uploads `galley-pwa` for any other static HTTPS host.
- **Web storage:** `src/store/kv.web.ts` stores the same keys in **IndexedDB** (asks for persistent storage), falling back to localStorage, then memory, so storage problems never block boot. Native builds keep `expo-sqlite/kv-store` via `src/store/kv.ts`. (expo-sqlite on web needs SharedArrayBuffer / cross-origin-isolation headers that iOS home-screen apps and static hosts can't guarantee.)
- **Web layout:** bottom tab bar on phones (clear of the iPhone home indicator), top-right pill on wide screens; solid compact headers instead of native large titles; light theme on web to match the fixed web palette.
- **Plate photos** on web are kept as data URLs in IndexedDB (no document directory in browsers).
- **Barcode scan** works in the browser camera (expo-camera web scanner); the Open Food Facts lookup no longer sends a custom User-Agent from the browser (it is ignored there and forces a CORS preflight).

### Added — Galaxy Z Fold 5 and iPhone 17 Pro Max
- `docs/DEVICE_TEST_PLAN.md`: a tick-list for both phones (fold/unfold mid-Cook-Mode, Flex Mode, split screen, cover vs inner screen; iPhone home-screen install, Dynamic Island, landscape, offline, camera) plus the `adb` commands to measure jank, frame times, cold start and memory on the Fold.
- Fold/unfold keeps the running activity: the SDK 57 manifest already declares `smallestScreenSize`/`density`/`screenLayout` changes and `resizeableActivity` (checked in a fresh `expo prebuild`), so an open Cook Mode step or half-typed text survives.
- iPhone PWA: content stays inside the safe area (Dynamic Island, landscape side insets, home indicator); no double-tap zoom delay; every text field is 16 px so Safari never zooms on focus.
- **Barcode scanning in iPhone Safari works offline and with no third-party request:** Safari has no built-in barcode detector, so expo-camera loads the zxing WebAssembly decoder, by default from a public CDN. Galley now ships its own copy (`dist/zxing/`, precached) and points the decoder at it (`src/components/web-scanner.web.ts`).
- Benchmarks: `npm run bench` (engine; slowest p95 1.9 ms with 306 recipes, budget one 120 Hz frame = 8.3 ms, enforced in CI) and `scripts/bench-web.js` (PWA at 4x CPU slowdown on fast 4G: usable in 2.5 s cold, 0.65 s offline relaunch, 515 KB gzipped).

### Changed — Galley Plus on sideload builds
- Builds made with `EXPO_PUBLIC_GALLEY_PLUS_PREVIEW=1` include Plus outright, because a sideloaded APK or a PWA has no store to buy from. The GitHub Actions builds and the EAS **preview** profile set it; EAS **production** (store) builds never do, so the one-time unlock is unchanged there.

### Fixed — web
- Entrance and layout animations stalled inside hidden tab panels on web, leaving cards stuck mid-animation: overlapping text on Cook and a **blank Plan tab**. Entrance/layout presets in `theme/motion.ts` are now native-only; press springs still animate on web.
- Text fields in a row (Tare item/price, Pantry add + Scan, Shield add) pushed their neighbours off-screen on narrow web screens such as the Fold 5 cover screen (`minWidth: 0` on the flex inputs).
- `scripts/serve-dist.mjs` gzips like a real host, so local load numbers are realistic.
- Codex review (PR #4): web storage reads the newest copy after an IndexedDB write fails (no stale journal/pantry after reload); the service worker never replaces the cached app with a host error page (e.g. 503); the local server answers a malformed URL with 400 instead of crashing; the APK job's Gradle cache is keyed on `package-lock.json` (setup-java failed when `android/` didn't exist yet).

### Windows and Linux tooling
- `galley.sh` for Linux/macOS: `setup`, `run`, `web`, `pwa`, `apk`, `test`. `BUILD-PWA.bat` builds the PWA on Windows and opens it for one-click install. `scripts/serve-dist.mjs` is a zero-dependency static server for both.
- `SETUP-AND-RUN.bat` now installs with `npm ci` from the lockfile. It used to rewrite `package.json` to Expo SDK 56 and delete the lockfile, which would have broken the SDK 57 project. `BUILD-APP.bat` also uses `npm ci`.
- `.gitattributes`: `.bat` files are always CRLF, `.sh` always LF, on every OS.
- `react-native-web` and `@expo/metro-runtime` added (versions from SDK 57's bundled list); `npm ci` still installs clean.

---

## [0.7.0] — 2026-12-18

"Roadmap" release: closes every open roadmap item that code can close, adds Galley Plus, and gets the build store-ready.
Verified in-repo: **`tsc --noEmit` 0 errors · engine 151/151 tests · Metro bundles OK for Android and iOS (`expo export`) · `expo prebuild` (Android + iOS) resolves all config plugins with compile/target SDK 36 and iOS scene support.** Built on Expo SDK 57. Not yet checked on a physical device.

### Added — Galley Plus (one-time unlock)
- Chris chose **free + one-time Plus unlock** on 2026-12-18. Plus = **Plan** (with **Use it all**) + **Cook Journal** (post-cook photo/rating, History). Cook, Pantry, scan, Shield, Cook Mode, Tare and Kitchen stay free.
- `expo-iap` (StoreKit 2 / Play Billing) behind a lazy loader, so **Expo Go still runs**; product id `galley_plus`. Silent restore on launch, **Restore purchase** button, acknowledges/finishes every purchase.
- Entitlement is cached on device (`galley:plus:v1`): once bought it works offline forever, and an unreachable store or empty restore never re-locks a buyer.
- Paywall (`PlusGate`) says what's free, what Plus adds, and the one-time price; `__DEV__` builds get "Dev: unlock for testing".
- A pending purchase (deferred payment, Ask to Buy) stops the spinner and says it's waiting; Plus unlocks when the store confirms.
- "I made this" and Cook Mode's Done still deduct the pantry for everyone; the journal step only opens with Plus.

### Added — barcode memory (offline product names)
- Every name you confirm for a scanned code is remembered on device (`galley:barcodes:v1`). Repeat scans resolve **instantly with no network**. UPC-A and its EAN-13 form match the same item; alphanumeric Code 128 values keep their full identity and skip the product lookup.
- Open Food Facts is only asked for codes Galley has never seen (v2 API, 4 s timeout, product-name field only); a placeholder is never memorised.

### Added — Pantry expiry editing
- Tap any pantry item to open an editor sheet: set days left with a stepper or quick picks (Today, 3 days, 1 week, 2 weeks, 1 month, No expiry), change the amount and unit, or remove it. Untouched expiries keep their exact timestamp.
- New shared `BottomSheet` component (slides up on phones, centred card on tablets), height-capped to the safe area with a scrolling body so it works on landscape phones and with the keyboard up.

### Added — Swap table 8 → 59 ingredients
- Dairy, eggs, baking (leaveners, flours, sugars, starches), acids and condiments, aromatics and herbs, stocks, fats and staples, each with a ratio and a note on what changes.
- Lookup resolves plurals and aliases ("eggs", "scallions") and strips a leading amount ("2 cups buttermilk", "1/2 cup of milk"), but never matches a word inside a different ingredient ("garlic powder" is not "garlic"); type-ahead suggestions and a browse-all list in Kitchen ▸ Swap.

### Added — two-pane Cook on wide screens
- On tablets, unfolded foldables (e.g. Galaxy Z Fold inner screen) and landscape: a **master list** of everything you can make now (with time, "uses expiring" and Shield badge) beside the recipe detail. Phones keep the single "one thing to cook" pick.

### Changed — barcode scan screen restyled
- Camera in a rounded card with a reticle and live status, a result hero card (Known item / Product found / New barcode) where you confirm or edit the name, "Scan another", and a hand-entry card. Two columns on wide screens.

### Build / store readiness
- **Android target and compile SDK 36** pinned with `expo-build-properties` (Play requires API 36 since 31 Aug 2026).
- **iOS 27 readiness:** `ios.enableSceneSupport` on (SDK 57 apps built with the iOS 27 SDK won't launch without the UIKit scene lifecycle).
- `expo-iap` pinned to the Google Play store on Android (`openiapStore=play`).
- `eas.json`: production builds are app bundles; submit profiles for Play **closed** testing (alpha track) and production (draft), and iOS.
- `app.json`: version 0.7.0, `ITSAppUsesNonExemptEncryption: false`, RECORD_AUDIO blocked, `expo-system-ui` added so Android follows dark mode.
- `docs/release/`: **STORE_RUNBOOK.md** (Play + App Store steps incl. the 12-tester/14-day closed test), **PRIVACY_POLICY.md**, **STORE_LISTING.md** (copy, Plus product, Data safety / App Privacy answers).
- `.gitignore` keeps `secrets/`, keystores and `.p8` keys out of git. Lockfile updated for the new packages; `npm ci` passes clean.

---

## [0.6.0] — 2026-12-17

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

> The code roadmap is complete as of 0.8.0 (2026-12-22). What's left needs Chris's accounts, settings or devices.

- **Merge** PRs #1 → #2 → #3 → #4 into `main`.
- **Repo settings:** add the four `ANDROID_*` signing secrets; Settings ▸ Pages ▸ Source: GitHub Actions.
- **Device test** on the Galaxy Z Fold 5 and iPhone 17 Pro Max (`docs/DEVICE_TEST_PLAN.md`).
- **Store launch:** Play closed test → production, App Store / TestFlight, Plus price (`docs/release/STORE_RUNBOOK.md`).
- **Native iOS sideload** once an Apple Developer account exists (the PWA covers iOS until then).
- When moving to Expo SDK 58: drop `ios.enableSceneSupport` (built in from SDK 58).
