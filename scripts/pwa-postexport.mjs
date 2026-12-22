// Finishes the web export in dist/ as an installable, offline PWA:
//  - fills %BASE_URL% in index.html, manifest and service worker
//  - writes the precache list + a content-hash version into sw.js
//  - adds 404.html (SPA fallback for static hosts like GitHub Pages)
// Usage: node scripts/pwa-postexport.mjs [distDir]   (reads EXPO_BASE_URL)
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative, sep } from "node:path";

const dist = process.argv[2] || "dist";
const base = (process.env.EXPO_BASE_URL || "").replace(/\/+$/, "");

// Self-host the zxing WebAssembly decoder used for barcode scanning in Safari
// (see src/components/web-scanner.web.ts). Resolved through barcode-detector so
// it is always the exact version expo-camera's polyfill loads.
const req = createRequire(import.meta.url);
const zxingEntry = req.resolve("zxing-wasm/reader", { paths: [dirname(req.resolve("barcode-detector"))] });
const zxingRoot = zxingEntry.slice(0, zxingEntry.lastIndexOf(`${sep}zxing-wasm${sep}`) + `${sep}zxing-wasm`.length);
mkdirSync(join(dist, "zxing"), { recursive: true });
copyFileSync(join(zxingRoot, "dist", "reader", "zxing_reader.wasm"), join(dist, "zxing", "zxing_reader.wasm"));

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

const files = walk(dist);
const hash = createHash("sha256");
for (const f of files.sort()) if (!f.endsWith("sw.js")) hash.update(f).update(readFileSync(f));
const version = hash.digest("hex").slice(0, 12);

const skip = new Set(["sw.js", "metadata.json", "404.html"]);
const precache = files
  .map((f) => relative(dist, f).split(sep).join("/"))
  .filter((f) => !skip.has(f) && !f.endsWith(".map"))
  .map((f) => `${base}/${f}`);
precache.push(`${base}/`);

const fill = (file, extra = (s) => s) => {
  const p = join(dist, file);
  writeFileSync(p, extra(readFileSync(p, "utf8").replaceAll("%BASE_URL%", base)));
};
fill("index.html");
fill("manifest.webmanifest");
fill("sw.js", (s) => s
  .replace("%SW_VERSION%", version)
  .replace("/*%PRECACHE%*/ []", JSON.stringify(precache, null, 1)));
copyFileSync(join(dist, "index.html"), join(dist, "404.html"));

console.log(`PWA ready: ${precache.length} files precached, version ${version}, base "${base || "/"}"`);
