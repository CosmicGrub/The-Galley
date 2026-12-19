// Renders Galley's PWA / home-screen icons from one SVG using the preinstalled
// Playwright Chromium. Run: node scripts/make-icons.js  (writes public/icons/*.png)
const path = require("path");
const { chromium } = require("playwright");

const glyph = (s) => `
  <g transform="translate(${s * 0.5} ${s * 0.5}) scale(${s / 512})" fill="none" stroke="#FFF8EE" stroke-linecap="round" stroke-linejoin="round">
    <!-- pot -->
    <path d="M-150 -10 H150 V70 a70 70 0 0 1 -70 70 H-80 a70 70 0 0 1 -70 -70 Z" stroke-width="26" fill="rgba(255,248,238,0.12)"/>
    <path d="M-182 -10 H-150 M150 -10 H182" stroke-width="26"/>
    <path d="M-110 -40 H110" stroke-width="22"/>
    <!-- steam -->
    <path d="M-60 -80 c-24 -26 24 -44 0 -76 M0 -86 c-24 -26 24 -44 0 -76 M60 -80 c-24 -26 24 -44 0 -76" stroke-width="18"/>
  </g>`;

const svg = (s, { maskable }) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#E8743B"/><stop offset="0.55" stop-color="#C2562B"/><stop offset="1" stop-color="#9E3F1C"/>
  </linearGradient></defs>
  <rect width="${s}" height="${s}" rx="${maskable ? 0 : s * 0.22}" fill="url(#g)"/>
  <g transform="translate(${s * 0.5} ${s * 0.5}) scale(${maskable ? 0.72 : 0.86}) translate(${-s * 0.5} ${-s * 0.5})">${glyph(s)}</g>
</svg>`;

// Android adaptive-icon foreground: glyph only, transparent, inside the 66% safe zone.
const foreground = (s) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <g transform="translate(${s * 0.5} ${s * 0.5}) scale(0.6) translate(${-s * 0.5} ${-s * 0.5})">${glyph(s)}</g>
</svg>`;

const out = [
  ["icon-192.png", 192, false], ["icon-512.png", 512, false],
  ["maskable-192.png", 192, true], ["maskable-512.png", 512, true],
  // iOS ignores transparency and rounds corners itself: full-bleed square.
  ["apple-touch-icon.png", 180, true], ["favicon-64.png", 64, false],
  // Native app icons (Android/iOS builds via app.json).
  ["../../assets/icon.png", 1024, true], ["../../assets/adaptive-icon.png", 1024, "fg"],
];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [name, s, maskable] of out) {
    await page.setViewportSize({ width: s, height: s });
    await page.setContent(`<html><body style="margin:0;background:transparent">${maskable === "fg" ? foreground(s) : svg(s, { maskable })}</body></html>`);
    await page.locator("svg").screenshot({ path: path.join(__dirname, "..", "public", "icons", name), omitBackground: true });
  }
  await browser.close();
})();
