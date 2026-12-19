// Barcode scanning in the PWA. Chrome/Edge on Android, Windows and Linux have a
// built-in BarcodeDetector; Safari (iPhone / iPad) does not, so expo-camera falls
// back to the zxing-wasm polyfill, which by default downloads its WebAssembly
// from a public CDN. Point it at our own copy instead (copied into dist/zxing/ by
// scripts/pwa-postexport.mjs and precached by the service worker), so scanning
// works offline and Galley makes no third-party requests.
let prepared: Promise<void> | null = null;

export function prepareWebScanner(): Promise<void> {
  if (prepared) return prepared;
  prepared = (async () => {
    // Built-in detector (Chromium browsers): expo-camera uses it, no wasm needed.
    if (typeof (globalThis as { BarcodeDetector?: unknown }).BarcodeDetector !== "undefined") return;
    try {
      const manifest = document.querySelector<HTMLLinkElement>('link[rel="manifest"]')?.href ?? location.href;
      const wasmUrl = new URL("zxing/zxing_reader.wasm", manifest).href;
      const mod = await import("barcode-detector");
      mod.setZXingModuleOverrides({
        locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? wasmUrl : prefix + path),
      });
    } catch {
      // Polyfill unavailable: hand entry still works.
    }
  })();
  return prepared;
}
