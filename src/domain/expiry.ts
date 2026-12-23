// Expiry editing helpers. The shelf-life table guesses an expiry when an item is
// added (shelflife.ts); these let the person correct it: "this milk is good for
// 5 more days", "the cheese doesn't go off", "this chicken goes today".
import { PantryItem } from "./types";

export const DAY_MS = 24 * 60 * 60 * 1000;

/** Whole days until expiry, rounding up (expires later today = 1, already past = 0 or less). */
export function daysLeft(expiresAt: number | undefined, now = Date.now()): number | null {
  if (expiresAt == null) return null;
  return Math.ceil((expiresAt - now) / DAY_MS);
}

/**
 * Set an item's expiry to `days` from now. `null` clears it (non-perishable).
 * Negative days are clamped to 0 ("use today").
 */
export function withExpiryDays(item: PantryItem, days: number | null, now = Date.now()): PantryItem {
  if (days == null) {
    const { expiresAt: _e, ...rest } = item;
    return { ...rest, perishable: false };
  }
  const d = Math.max(0, Math.round(days));
  // daysLeft() rounds up, so this reads back as exactly `d` for the next 24 h.
  return { ...item, perishable: true, expiresAt: now + d * DAY_MS };
}

/** Past its "use today" day. */
export function isExpired(item: PantryItem, now = Date.now()): boolean {
  const d = daysLeft(item.expiresAt, now);
  return d != null && d < 0;
}

/** Human label used on chips and in the editor. */
export function expiryLabel(days: number | null): string {
  if (days == null) return "no expiry";
  if (days < 0) return "expired";
  if (days === 0) return "use today";
  if (days === 1) return "1 day left";
  return `${days} days left`;
}

/** Items expiring within `withinDays`, soonest first. */
export function useSoon(pantry: PantryItem[], withinDays = 3, now = Date.now()): PantryItem[] {
  return pantry
    .filter((p) => { const d = daysLeft(p.expiresAt, now); return d != null && d <= withinDays; })
    .sort((a, b) => (a.expiresAt ?? 0) - (b.expiresAt ?? 0));
}
