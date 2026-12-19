# Galley

A privacy-first, **offline** kitchen companion. One shared **Pantry** feeds four tools:

- **Cook** — one recipe you can fully make from what's on hand (not twenty). "Spin again" walks the ranked list and prioritizes using up what's about to spoil.
- **Pantry** — the shared source of truth Cook reads from.
- **Tare** — live in-cart grocery total that remembers your store prices.
- **Kitchen** — Ripe (produce ripeness/storage) + Swap (substitutions & reverse-scaling).

## Platforms

Android (APK now, Play Store later), iOS / iPadOS (installable PWA until a native
build can be sideloaded), Windows and Linux (installable PWA). GitHub Actions
builds the APK and the PWA on every push; see **[docs/PLATFORMS.md](docs/PLATFORMS.md)**.

## Built to current Expo conventions

This v0.2 conforms to the Expo UI guidelines:

- **NativeTabs** (`expo-router/unstable-native-tabs`) with **SF Symbol** icons (`sf=`/`md=`) — not JS tabs or `@expo/vector-icons`.
- **`Color` semantic API** (`theme/colors.ts`) — system colors that auto-adapt to light/dark; brand accents are fixed hex.
- **`expo-sqlite/kv-store`** for persistence — *not* `@react-native-async-storage/async-storage` (a removed module).
- **`React.use`** for context (not `useContext`), **`process.env.EXPO_OS`** (not `Platform.OS`).
- Native **stack large titles** instead of in-page title text; **`ScrollView contentInsetAdjustmentBehavior="automatic"`** for safe areas.
- **`boxShadow`** + **`borderCurve: "continuous"`**, **flex `gap`**, **Reanimated** entering/layout animations, **haptics** on iOS, **`selectable`** text, **`tabular-nums`** counters.
- **`@/` path aliases**; routes live only in `app/`, everything else under `src/`.

## Why offline & local

All logic and reference data ship in the app bundle; all user data is local (SQLite-backed KV). No account, no backend, no ads, no analytics. The only network call is an *optional* barcode lookup that degrades to manual entry — which is also why it ships fast (no server to build).

## Verify the core (no device needed)

```bash
npm install
npm test          # 24 assertions over the pure engine — all pass
```

The engine (`src/domain/*`) is plain TypeScript with zero React/native deps, so it's unit-tested independently of the UI.

## Run the app

```bash
npx expo install --fix   # aligns every native dep to the installed Expo SDK
npx expo start           # Expo Go: scan the QR. (No custom native modules needed.)
```

> Version note: package.json targets a recent SDK; `expo install --fix` rewrites
> versions to match whatever Expo SDK resolves. If you're on Reanimated 3 rather
> than 4, change the babel plugin to `react-native-reanimated/plugin`.

## Ship to both stores (fastest path)

```bash
npm i -g eas-cli && eas login
eas build:configure
eas build --platform all       # one codebase -> iOS + Android
eas submit --platform ios      # Apple Developer account ($99/yr)
eas submit --platform android  # Play Console ($25 once)
eas update --branch production  # OTA recipe/data updates, no store review
```

## Structure

```
app/                      Routes ONLY (Expo convention)
  _layout.tsx             NativeTabs + providers
  (cook)/_layout.tsx      per-tab Stack (large title)
  (cook)/index.tsx        Cook — "/" route, drives the matcher
  (pour|pantry|tare|kitchen)/index.tsx
src/
  domain/                 PURE, TESTED logic (no React)
    types · normalize · matcher · convert · swap
  data/                   bundled reference data (OTA-updatable)
  store/storage.ts        expo-sqlite/kv-store persistence
  components/             pantry-provider (React.use) · ui · tab-stack
  theme/colors.ts         Color semantic API + brand accents
test/engine.test.ts       24 assertions over the real engine
```

## Roadmap (post-launch, low-risk)

1. Barcode → pantry (Open Food Facts, optional/offline-degrading).
2. Meal-plan layer (stubbed in `store/storage.ts`) → shopping list → Tare.
3. Link previews + context menus on recipes (Share/Save) per Expo conventions.
4. Expand bundled datasets; ship via `eas update`, no review.
