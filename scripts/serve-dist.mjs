// Tiny zero-dependency static server for the PWA build (Windows, Linux, macOS).
// Usage: node scripts/serve-dist.mjs [dist] [port]   then open http://localhost:8080
// Unknown paths fall back to index.html so deep links work, like a real host.
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";

const root = resolve(process.argv[2] || "dist");
const port = Number(process.argv[3] || process.env.PORT || 8080);
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".ttf": "font/ttf", ".wasm": "application/wasm",
};

createServer((req, res) => {
  const path = decodeURIComponent((req.url || "/").split("?")[0]);
  let file = normalize(join(root, path));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file)) file = join(root, "index.html");
  res.writeHead(200, {
    "content-type": types[extname(file)] || "application/octet-stream",
    "cache-control": file.endsWith("sw.js") || file.endsWith(".html") ? "no-cache" : "public, max-age=31536000, immutable",
  });
  createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Galley PWA on http://localhost:${port}  (Ctrl+C to stop)`));
