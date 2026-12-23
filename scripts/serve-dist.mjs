// Tiny zero-dependency static server for the PWA build (Windows, Linux, macOS).
// Usage: node scripts/serve-dist.mjs [dist] [port]   then open http://localhost:8080
// Only this computer can reach it; set HOST=0.0.0.0 to serve your network.
// Unknown paths fall back to index.html so deep links work, like a real host.
import { createServer } from "node:http";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";
import { createGzip } from "node:zlib";

const root = resolve(process.argv[2] || "dist");
if (!existsSync(join(root, "index.html"))) {
  console.error(`No web build in ${root}. Run "npm run build:web" first.`);
  process.exit(1);
}
const port = Number(process.argv[3] || process.env.PORT || 8080);
const types = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".ttf": "font/ttf", ".wasm": "application/wasm",
};

createServer((req, res) => {
  let path;
  try { path = decodeURIComponent((req.url || "/").split("?")[0]); }
  catch { res.writeHead(400).end("Bad request"); return; } // malformed %-escape must not kill the server
  let file = normalize(join(root, path));
  if (file !== root && !file.startsWith(root.endsWith(sep) ? root : root + sep)) { res.writeHead(403).end(); return; }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  if (!existsSync(file)) {
    // A missing asset must be a 404, not the app's HTML served as JavaScript.
    if (extname(file)) { res.writeHead(404).end("Not found"); return; }
    file = join(root, "index.html");
  }
  // gzip text and wasm like real static hosts do, so local load tests are realistic.
  const gzip = /\bgzip\b/.test(String(req.headers["accept-encoding"])) && /\.(html|js|css|json|webmanifest|svg|wasm)$/.test(file);
  res.writeHead(200, {
    "content-type": types[extname(file)] || "application/octet-stream",
    "cache-control": file.endsWith("sw.js") || file.endsWith(".html") ? "no-cache" : "public, max-age=31536000, immutable",
    ...(gzip ? { "content-encoding": "gzip", vary: "accept-encoding" } : {}),
  });
  const body = createReadStream(file);
  body.on("error", () => res.destroy());
  (gzip ? body.pipe(createGzip()) : body).pipe(res);
}).listen(port, process.env.HOST || "127.0.0.1", () => console.log(`Galley PWA on http://localhost:${port}  (Ctrl+C to stop)`));
