import React, { createContext, useCallback } from "react";
import { usePersisted } from "@/components/use-persisted";
import { loadShopping, saveShopping } from "@/store/storage";
import { normalize } from "@/domain/normalize";

interface Ctx {
  list: string[];
  ready: boolean;
  add: (items: string | string[]) => void;
  remove: (item: string) => void;
  clear: () => void;
}
const ShoppingContext = createContext<Ctx | null>(null);

const EMPTY: string[] = [];

export function ShoppingProvider({ children }: { children: React.ReactNode }) {
  const { value: list, status, update } = usePersisted<string[]>(EMPTY, loadShopping, saveShopping);

  const add = useCallback((items: string | string[]) => {
    const incoming = (Array.isArray(items) ? items : [items]).map((s) => s.trim()).filter(Boolean);
    update((cur) => {
      const seen = new Set(cur.map((x) => normalize(x)));
      return [...cur, ...incoming.filter((i) => !seen.has(normalize(i)))];
    });
  }, [update]);
  const remove = useCallback((item: string) =>
    update((cur) => cur.filter((x) => normalize(x) !== normalize(item))), [update]);
  const clear = useCallback(() => update(() => []), [update]);

  return <ShoppingContext.Provider value={{ list, ready: status !== "loading", add, remove, clear }}>{children}</ShoppingContext.Provider>;
}
export function useShopping(): Ctx {
  const c = React.use(ShoppingContext);
  if (!c) throw new Error("useShopping must be used within ShoppingProvider");
  return c;
}
