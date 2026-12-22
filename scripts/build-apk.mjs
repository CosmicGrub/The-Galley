// Local Android APK build (Windows, Linux, macOS). Needs JDK 17 + Android SDK
// (ANDROID_HOME). Output: android/app/build/outputs/apk/release/app-release.apk
// No Android toolchain? Use the GitHub Actions "Build apps" workflow or EAS:
//   npx eas-cli build --profile preview --platform android
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const win = process.platform === "win32";
const run = (cmd, args, cwd) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", cwd, shell: win });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

if (!process.env.ANDROID_HOME && !process.env.ANDROID_SDK_ROOT) {
  console.error("ANDROID_HOME is not set. Install Android Studio (SDK) or use the cloud build (see docs/PLATFORMS.md).");
  process.exit(1);
}
run("npx", ["expo", "prebuild", "--platform", "android", "--no-install"]);
if (!existsSync("android")) process.exit(1);
run(win ? "gradlew.bat" : "./gradlew", ["assembleRelease"], "android");
console.log("\nAPK: android/app/build/outputs/apk/release/app-release.apk");
