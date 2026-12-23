# Galley on every platform

One codebase (Expo SDK 57 / React Native 0.86) ships to four places:

| Platform | What you install | How it's built | Offline | Plus |
|---|---|---|---|---|
| **Android** | Native app: sideload **APK** (now), Play Store **AAB** (later) | GitHub Actions "Build apps" → `galley-android-apk`; or `./galley.sh apk` / `npm run build:apk`; or `eas build --profile preview` | Yes | Included in sideload builds |
| **iOS / iPadOS** | **PWA** via Safari ▸ Share ▸ *Add to Home Screen* (until a native build can be sideloaded or listed) | GitHub Actions → `galley-pwa` + GitHub Pages | Yes, after first open | Included |
| **Windows 10/11** | **PWA** installed from Edge or Chrome (own window, Start menu, taskbar) | Same PWA; `BUILD-PWA.bat` builds and serves it locally | Yes | Included |
| **Linux** | **PWA** installed from Chrome, Chromium, Edge or Brave | Same PWA; `./galley.sh pwa` | Yes | Included |

The native iOS app (App Store / TestFlight) still builds with EAS as before; see
`docs/release/STORE_RUNBOOK.md`. Store builds never include Plus for free.

## Android APK

**Easiest:** open the repo's **Actions ▸ Build apps** run for the latest `main`
commit (or any PR) and download the **galley-android-apk** artifact. Tagging a
version (`git tag v0.8.0 && git push --tags`) also attaches the APK and the PWA
zip to a GitHub Release, which is the simplest link to share.

Install on the phone: open the `.apk`, allow *Install unknown apps* for your
browser or file manager when asked, then open Galley.

**Signing (do once):** add the four `ANDROID_*` repository secrets
(Settings ▸ Secrets and variables ▸ Actions). The workflow then signs every APK
with the same key, so new versions install over old ones and keep your data.
Without the secrets the APK is signed with the debug key from Expo's public
template. Anyone has that key, so use those builds for testing only. They can't
install over a Galley signed with your own key (uninstalling first wipes its
data), and `v*` tags refuse to build a release without the secrets.

The APK contains arm64-v8a, armeabi-v7a and x86_64 code, so it runs on phones,
tablets, Chromebooks and the Android emulator. It targets and compiles against
API 36. Barcode scanning and plate photos use the camera permission only.

A sideloaded APK and the future Play Store build are signed with different
keys, so moving from one to the other means an uninstall.

**Local build** (needs JDK 17 and the Android SDK with `ANDROID_HOME` set):
`./galley.sh apk` (Linux/macOS) or `npm run build:apk` (Windows). Output:
`android/app/build/outputs/apk/release/app-release.apk`.

## PWA (iOS, Windows, Linux, and any browser)

`npm run build:web` exports the app to `dist/` and then runs
`scripts/pwa-postexport.mjs`, which:

- fills in the hosting base path (`EXPO_BASE_URL`, e.g. `/The-Galley` for GitHub Pages),
- writes a service worker precache list with a content-hash version, so the
  whole app (all recipes and reference data) works **offline** after the first
  load, and a new deploy replaces the cache on the next launch,
- adds `404.html` so deep links work on static hosts.

Hosting: the workflow deploys `main` to **GitHub Pages** once
*Settings ▸ Pages ▸ Source* is set to **GitHub Actions**
(URL: `https://cosmicgrub.github.io/The-Galley/`). Any static HTTPS host works
too (Netlify, Cloudflare Pages, a NAS): upload the `galley-pwa` artifact as-is.
Service workers need **HTTPS** (or `localhost`).

Install:
- **iPhone / iPad:** open the URL in **Safari** ▸ Share ▸ **Add to Home Screen**.
  It opens full-screen with its own icon. Camera barcode scanning works in the
  installed app (iOS asks for camera access the first time).
- **Windows:** open the URL in **Edge** or **Chrome** ▸ the *Install* icon in the
  address bar (or ⋯ ▸ Apps ▸ Install Galley). It gets a Start menu entry and
  can be pinned to the taskbar.
- **Linux:** **Chrome / Chromium / Edge / Brave** ▸ address-bar *Install* icon.
  It appears in your desktop's app launcher. (Firefox can use Galley as a
  website but doesn't install PWAs.)
- **Local test on a PC:** `BUILD-PWA.bat` (Windows) or `./galley.sh pwa`
  (Linux) builds and serves it on `http://localhost:8080`.

### How the web build differs from the native apps

| Area | Native (Android / iOS store) | PWA |
|---|---|---|
| Storage | `expo-sqlite/kv-store` | IndexedDB (`src/store/kv.web.ts`), falls back to localStorage, then memory; asks the browser to keep data persistent |
| Tabs | Native tab bar | Floating bar: bottom on phones, top-right on wide screens |
| Titles | Native large titles | Compact solid header |
| Entrance animations | Reanimated springs | Off (they stall inside hidden tab panels on web); press feedback still animates |
| Plate photos | Copied into app documents | Stored inline in IndexedDB |
| Haptics | iOS | None |
| Plus | One-time store purchase | Included (no store on the web) |
| Theme | Follows light/dark | Light |

Data lives in the browser profile (iOS: in the home-screen app). Each platform
keeps its own copy; there is no sync between devices (Galley has no accounts).
iOS keeps home-screen app data; deleting the home-screen icon deletes it.

## Your phones

Galaxy Z Fold 5 (APK) and iPhone 17 Pro Max (PWA): see
[DEVICE_TEST_PLAN.md](DEVICE_TEST_PLAN.md) for what was checked, the benchmarks,
and the on-device checklist.

## Development on Windows and Linux

| Task | Windows | Linux / macOS |
|---|---|---|
| First setup | `SETUP-AND-RUN.bat` | `./galley.sh setup` |
| Dev server (Expo Go / dev build) | `RUN.bat` | `./galley.sh run` |
| Web dev server | `npm run web` | `./galley.sh web` |
| Tests | `TEST-ENGINE.bat` | `./galley.sh test` |
| PWA build + serve | `BUILD-PWA.bat` | `./galley.sh pwa` |
| Cloud APK via EAS | `BUILD-APP.bat` | `npx eas-cli build --profile preview -p android` |

`.gitattributes` keeps `.bat` files CRLF and `.sh` files LF on every OS.
`SETUP-AND-RUN.bat` now installs with `npm ci` from the lockfile; it no longer
rewrites `package.json` to an older Expo SDK.
