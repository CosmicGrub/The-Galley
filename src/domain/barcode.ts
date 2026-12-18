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

/** Keep digits only; UPC-A (12) is stored as its EAN-13 form (leading 0) so both scans hit. */
export function normalizeCode(raw: string): string | null {
  const d = (raw ?? "").replace(/\D/g, "");
  if (d.length < 6 || d.length > 14) return null;
  if (d.length === 12) return "0" + d;
  if (d.length === 14 && d.startsWith("0")) return d.slice(1); // GTIN-14 with 0 indicator → EAN-13
  return d;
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
  const d = (raw ?? "").replace(/\D/g, "");
  return `item ${d.slice(-4) || "?"}`;
}
