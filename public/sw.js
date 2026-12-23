/* Galley service worker: makes the PWA work fully offline after first load.
 * Precache list + version are filled in by scripts/pwa-postexport.mjs at build time. */
const VERSION = "%SW_VERSION%";
const BASE = "%BASE_URL%";
const PRECACHE = /*%PRECACHE%*/ [];
const CACHE = "galley-" + VERSION;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => 
      // "reload" skips the browser's HTTP cache, so a new release never precaches old files.
      c.addAll(PRECACHE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("galley-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const cachedShell = () => caches.match(BASE + "/index.html").then((r) => r || caches.match(BASE + "/"));

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Only our own origin; Open Food Facts lookups etc. go straight to the network.
  if (url.origin !== self.location.origin) return;

  // App navigations: network first (picks up new releases), cached shell offline.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // A host error page (e.g. 503) must never replace the working shell.
          if (!res.ok) return cachedShell().then((r) => r || res);
          // Opening an image or JSON file directly is a navigation too; only pages are the shell.
          if (!(res.headers.get("content-type") || "").includes("text/html")) return res;
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(BASE + "/index.html", copy)).catch(() => {});
          return res;
        })
        .catch(() => cachedShell()),
    );
    return;
  }

  // Hashed bundles, icons, fonts: cache first, then network (and remember it).
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      }
      return res;
    })),
  );
});
