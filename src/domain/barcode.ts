// Barcode → item name, offline first.
//
// Galley ships no product database. Instead it *learns*: every time you confirm a
// name for a scanned code, that pair is kept on the device. The next scan of the
// same product resolves instantly with no network. Open Food Facts (open data) is
// only asked when the code has never been seen, and a failed or slow lookup never
// blocks adding the item.
//
// Pure functions only; persistence lives in src/store/storage.ts.

export interface BarcodeMemory { [code: string]: { name: string; seenAt: number } }

/**
 * Stable identity for a scanned code.
 * - Numeric codes (EAN/UPC/GTIN, spaces or dashes allowed): digits only, and
 *   UPC-A (12) is stored as its EAN-13 form (leading 0) so both scans hit.
 * - Anything else (alphanumeric Code 128 etc.) keeps its full trimmed value, so
 *   "ABC123456" and "XYZ123456" never collide.
 */
export function normalizeCode(raw: string): string | null {
  const t = (raw ?? "").trim();
  if (!t) return null;
  if (!/^[\d\s-]+$/.test(t)) return t.length <= 48 ? t : null;
  const d = t.replace(/\D/g, "");
  if (d.length < 6 || d.length > 14) return null;
  if (d.length === 12) return "0" + d;
  if (d.length === 14 && d.startsWith("0")) return d.slice(1); // GTIN-14 with 0 indicator → EAN-13
  return d;
}

/** True for numeric retail codes a product database can look up (EAN-8/UPC/EAN-13/GTIN-14). */
export function isGtin(code: string | null | undefined): boolean {
  return !!code && /^\d{8,14}$/.test(code);
}

/** GS1 mod-10 check digit for EAN-8/UPC-A/EAN-13/GTIN-14. */
export function hasValidCheckDigit(code: string): boolean {
  if (!/^\d+$/.test(code) || ![8, 12, 13, 14].includes(code.length)) return false;
  const digits = code.split("").map(Number);
  const check = digits.pop()!;
  let sum = 0;
  // Weights alternate 3,1,... starting from the digit nearest the check digit.
  for (let i = digits.length - 1, w = 3; i >= 0; i--, w = w === 3 ? 1 : 3) sum += digits[i] * w;
  return (10 - (sum % 10)) % 10 === check;
}

export function lookupLocal(memory: BarcodeMemory, raw: string): string | null {
  const code = normalizeCode(raw);
  return code ? memory[code]?.name ?? null : null;
}

export function rememberBarcode(memory: BarcodeMemory, raw: string, name: string, now = Date.now()): BarcodeMemory {
  const code = normalizeCode(raw);
  const n = cleanProductName(name);
  if (!code || !n) return memory;
  return { ...memory, [code]: { name: n, seenAt: now } };
}

/** Tidy an Open Food Facts product name into a pantry-friendly one. */
export function cleanProductName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = raw.replace(/\s+/g, " ").trim().slice(0, 40).trim();
  return s.length ? s : null;
}

/** Placeholder shown when nothing is known about a code. */
export function placeholderFor(raw: string): string {
  const t = (raw ?? "").trim();
  const tail = /^[\d\s-]+$/.test(t) ? t.replace(/\D/g, "") : t;
  return `item ${tail.slice(-4) || "?"}`;
}
