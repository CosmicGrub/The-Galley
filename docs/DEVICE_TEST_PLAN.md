# Device test plan: Galaxy Z Fold 5 and iPhone 17 Pro Max

Chris's two phones. Android runs the native APK; iPhone runs the PWA (Safari ▸
Add to Home Screen) until a native iOS build can be sideloaded. Tick each box on
the device; anything that fails goes in the changelog as a bug with the step id.

## What was already checked in the sandbox (2026-12-19, 0.8.0)

Rendered the PWA in Chromium at each screen's CSS size, with every tab visited
and an overflow check (no element wider than the screen):

| Screen | Size (dp / pt) | Result |
|---|---|---|
| Z Fold 5 cover, portrait | 344 × 882 | OK after fixing the Pantry/Shield add row (Scan button was pushed off-screen) |
| Z Fold 5 inner, portrait | 690 × 829 | OK, two-pane Cook |
| Z Fold 5 inner, landscape | 829 × 690 | OK, two-pane Cook, top tab pill |
| iPhone 17 Pro Max, portrait | 440 × 956 | OK, bottom tab bar |
| iPhone 17 Pro Max, landscape | 956 × 440 | OK, two-pane Cook |

Also verified: the generated Android manifest (SDK 57 template) already handles
`screenSize | smallestScreenSize | screenLayout | density`, so folding or
unfolding the Fold 5 keeps the running activity (no restart, no lost Cook Mode
step) and the app is `resizeableActivity`. The Safari barcode decoder is
self-hosted and loads from Galley's own server (no CDN). Text inputs are 16 px,
so iOS never zooms when a field is focused.

Not checked here (needs the real hardware): touch feel, 120 Hz smoothness,
camera scanning, Safari specifics, fold transitions, battery and heat.

## Benchmarks

`npm run bench` (engine, Node on the build machine, 30 pantry items):

| Operation | 51 recipes p95 | 306 recipes p95 |
|---|---|---|
| Cook: match, rank, pick one | 0.11 ms | 0.45 ms |
| Cook: Shield verdicts for all | 0.20 ms | 0.73 ms |
| Plan: 5 nights + gaps | 0.44 ms | 1.86 ms |
| Use it all: best 3 | 0.20 ms | 0.91 ms |

Every engine operation stays far inside one 120 Hz frame (8.3 ms). Phones run
this JS 2-5x slower than a desktop core, which still leaves headroom.

`node scripts/bench-web.js` (PWA, phone viewport, CPU slowed 4x, fast-4G, gzip):
cold load to usable Cook screen **2.5 s** (first paint 2.0 s, 515 KB over the
wire), offline relaunch **0.65 s**, tab switch median **135 ms**, JS heap **28 MB**.
The 4x slowdown is a pessimistic stand-in; both of your phones are faster.

## Galaxy Z Fold 5 (Android APK)

Install: download `galley-android-apk` from the latest Actions run (or the
release), open it, allow the browser/Files app to install unknown apps.

- [ ] F1 Install over an older Galley APK keeps the pantry (needs the signing secrets set)
- [ ] F2 Cover screen: every tab fits, nothing clipped, keyboard doesn't cover the Add button
- [ ] F3 Inner screen: Cook shows the two-pane list + detail; Scan shows two columns
- [ ] F4 Start Cook Mode on the cover screen, unfold mid-recipe: same step, no reload. Fold again: same
- [ ] F5 Type half an item name, fold/unfold: text is still there
- [ ] F6 Flex Mode (half-folded on a table) and rotation: layout re-flows, nothing overlaps the hinge area badly
- [ ] F7 Split screen and pop-up view (swipe from the corner) at several sizes: usable at every size
- [ ] F8 Taskbar showing on the inner screen: bottom content isn't hidden behind it
- [ ] F9 Barcode scan from both screens; a known code resolves offline (airplane mode)
- [ ] F10 Dark mode on/off while open: colours follow
- [ ] F11 Plate photo in the journal: take one, reopen History, photo still shows after a restart
- [ ] F12 Scrolling long lists (Kitchen ▸ Swap ▸ Browse all) feels 120 Hz smooth

Measure (USB debugging on, PC with Android platform-tools):
```
adb shell dumpsys gfxinfo com.galley.app reset
# use the app for ~30 s: switch tabs, scroll Kitchen, step through Cook Mode
adb shell dumpsys gfxinfo com.galley.app | findstr /R "Janky 50th 90th 95th 99th"   (Windows)
adb shell dumpsys gfxinfo com.galley.app | grep -E "Janky|th percentile"            (Linux)
adb shell dumpsys meminfo com.galley.app | findstr TOTAL
adb shell am start -W -n com.galley.app/.MainActivity      # cold start: TotalTime
```
Targets: janky frames under 5%, 95th percentile under 16 ms, cold start under
1.5 s, total memory under 250 MB. Paste the output to Claude to log it.

## iPhone 17 Pro Max (PWA)

Install: open the Pages URL in **Safari** ▸ Share ▸ **Add to Home Screen** ▸ open
Galley from the home screen (not from Safari, or it isn't the installed app).

- [ ] I1 Launches full-screen with the Galley icon and no Safari bars
- [ ] I2 Title row sits below the Dynamic Island; tab bar sits above the home indicator
- [ ] I3 Landscape both ways: nothing under the Dynamic Island side; two-pane Cook
- [ ] I4 Tap into every text field: page does not zoom
- [ ] I5 Add pantry items, swipe Galley away, reopen: items are still there
- [ ] I6 Airplane mode, reopen from the home screen: app loads and works
- [ ] I7 Scan: allow camera, scan a grocery barcode (first time online, then again in airplane mode for a remembered code)
- [ ] I8 Journal photo from camera and from library; shows in History after a relaunch
- [ ] I9 Cook Mode: screen stays readable; Back/Next respond instantly
- [ ] I10 Deploy a new version, open Galley twice: the second launch shows the new version
- [ ] I11 Text size (Settings ▸ Display ▸ Text Size larger): layout still fits

Known iOS PWA limits (not bugs): Safari draws web apps at 60 Hz rather than
ProMotion 120 Hz; no haptics; the native-only motion (springy card entrances) is
off on the web build; deleting the home-screen icon deletes Galley's data.
Measuring needs Safari Web Inspector on a Mac; without one, time I1-I10 by eye
and note anything that feels slow.
