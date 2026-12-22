# Galley — store release runbook (0.7.0)

Everything the code can do for a store release is done in the repo. The steps
below need **your** accounts, money and identity, so only you can do them.
Work top to bottom; each step says where it happens.

## 0. One-time tools (your PC)
1. `npm i -g eas-cli` then `eas login` (free Expo account).
2. In the project folder: `eas init` (links the project, writes `extra.eas.projectId` into app.json; commit that change).
3. Bundle id / package are `com.galley.app` (app.json). **Change them now if you want your own reverse-domain** (e.g. `com.yourname.galley`); they can't change after the first store upload.

## 1. Android — Google Play
Requirement check (verified Dec 2026): new apps and updates must **target API 36 (Android 16)**; Galley pins
`compileSdkVersion`/`targetSdkVersion` 36 via `expo-build-properties` in app.json.

1. **Play Console account** — https://play.google.com/console, one-time US$25 fee, identity verification.
2. **Create the app** → name "Galley", free, category Food & Drink.
3. **Galley Plus product** — Monetize → Products → In-app products → *Create product*:
   - Product ID **`galley_plus`** (must match `PLUS_SKU` in `src/domain/plus.ts`)
   - Name "Galley Plus", description from STORE_LISTING.md, one-time price of your choice. Activate it.
   - Needs a payments profile (merchant account) set up first.
4. **Service account for uploads** — Setup → API access → create a service account with "Release manager", download the JSON key to `secrets/play-service-account.json` (git-ignored).
5. **First build** — `eas build -p android --profile production` (produces an .aab, versionCode auto-increments remotely).
   The very first upload must be manual: Play Console → Testing → Closed testing → create track → upload the .aab.
6. **Closed testing gate (personal accounts made after Nov 2023):** at least **12 testers opted in for 14 continuous days** before you can apply for production. Add testers by email list or Google Group, share the opt-in link, keep them opted in the whole 14 days, and ask them to actually open the app.
   After the first manual upload, later builds can go straight up: `eas submit -p android --profile closed --latest`.
7. **App content** forms: Privacy policy URL (host PRIVACY_POLICY.md anywhere public, e.g. GitHub Pages), Data safety (answers in STORE_LISTING.md), content rating questionnaire, target audience (13+ is simplest), ads = No.
8. **Testing purchases**: Setup → License testing → add tester Gmail addresses so they can buy Plus without being charged.
9. After 14 days: Dashboard → *Apply for production*, then `eas submit -p android --profile production --latest` (uploads as a draft release you then roll out).

## 2. iOS — App Store
1. **Apple Developer Program** — US$99/year, https://developer.apple.com/programs/.
2. `eas build -p ios --profile production` — EAS creates certificates and the provisioning profile for you (answer "yes" to the prompts).
3. **App Store Connect** → My Apps → + → new app, bundle id `com.galley.app`. Copy its **Apple ID (numeric)** into `eas.json` → `submit.production.ios.ascAppId`.
4. **In-app purchase**: App → Monetization → In-App Purchases → + → **Non-Consumable**, Product ID **`galley_plus`**, price tier, review screenshot of the paywall. Also sign the Paid Apps agreement (Business → Agreements) or purchases won't load.
5. `eas submit -p ios --profile production --latest` → appears in TestFlight. Test the purchase with a Sandbox account (Users and Access → Sandbox).
6. Fill App Privacy ("Data not collected"; see STORE_LISTING.md), screenshots (6.9" iPhone + 13" iPad, since tablets are supported), then submit for review with the IAP attached.
   `ITSAppUsesNonExemptEncryption` is already set to NO.

## 3. Before each release
- `npm run typecheck` · `npm test` · `npx expo export --platform android --platform ios`
- Bump `version` in app.json and package.json; build numbers auto-increment (`appVersionSource: remote`).
- Move the changelog entry from *Unreleased* to the new version.

## Known follow-ups
- Built on Expo SDK 57. iOS scene support is on (needed for iOS 27 SDK builds); drop `ios.enableSceneSupport` when moving to SDK 58, which has it built in.
- Galley Plus is verified on-device only (no receipt server), by design: offline-first, no accounts.
- Run on a phone with a development build (`RUN-DEVBUILD.bat`); an SDK 57 Expo Go may not be in the stores. Plus purchases can't be tested in Expo Go anyway. Use a development build (`RUN-DEVBUILD.bat`) or TestFlight / Play internal testing. In `__DEV__` the paywall has "Dev: unlock for testing".
