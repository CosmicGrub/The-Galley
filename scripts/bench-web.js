// PWA benchmark with Playwright (optional dev tool: `npx playwright install chromium` once).
// Serve the build first (npm run build:web && npm run serve:web), then:
//   node scripts/bench-web.js [url]
// Emulates a phone at 4x CPU slowdown on "fast 4G" for the cold load (a pessimistic
// stand-in for a 2-3 year old phone; Galaxy Z Fold 5 and iPhone 17 Pro Max are
// faster), then measures warm offline reload, tab switches and memory.
const { chromium } = require("playwright");
const url = process.argv[2] || "http://localhost:8080/";

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 440, height: 956 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (2 * 1024 * 1024) / 8 });
  let bytes = 0;
  cdp.on("Network.loadingFinished", (e) => { bytes += e.encodedDataLength; });

  const t0 = Date.now();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("tab", { name: "Cook" }).waitFor();
  await page.getByText("FILTERS", { exact: false }).first().waitFor();
  const coldMs = Date.now() - t0;
  const fcp = await page.evaluate(() => performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500); // let the service worker finish precaching

  // Warm, offline launch (what an installed PWA does on the train).
  await cdp.send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  const t1 = Date.now();
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByText("FILTERS", { exact: false }).first().waitFor();
  const warmOfflineMs = Date.now() - t1;

  // Tab switches (median of 3 rounds).
  const switches = [];
  for (let r = 0; r < 3; r++) for (const tab of ["Pantry", "Plan", "Tare", "Kitchen", "Cook"]) {
    const s = Date.now();
    await page.getByRole("tab", { name: tab }).click();
    await page.waitForFunction((t) => document.querySelector('[role="tab"][data-state="active"]')?.textContent === t, tab);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    switches.push(Date.now() - s);
  }
  switches.sort((a, b) => a - b);
  const heap = await page.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null);

  console.log(JSON.stringify({
    cpuSlowdown: "4x", network: "fast 4G (150 ms RTT, 9 Mbps)",
    coldLoadToUsableMs: coldMs, firstContentfulPaintMs: fcp && Math.round(fcp),
    transferredKB: Math.round(bytes / 1024),
    warmOfflineReloadMs: warmOfflineMs,
    tabSwitchMedianMs: switches[Math.floor(switches.length / 2)], tabSwitchMaxMs: switches[switches.length - 1],
    jsHeapMB: heap,
  }, null, 2));
  await browser.close();
})();
