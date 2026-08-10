import React, { createContext, useCallback, useEffect, useState } from "react";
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

export function ShoppingProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => { loadShopping().then((l) => { setList(l); setReady(true); }); }, []);

  const persist = useCallback((next: string[]) => { setList(next); void saveShopping(next); }, []);
  const add = useCallback((items: string | string[]) => {
    const incoming = (Array.isArray(items) ? items : [items]).map((s) => s.trim()).filter(Boolean);
    setList((cur) => {
      const seen = new Set(cur.map((x) => normalize(x)));
      const next = [...cur, ...incoming.filter((i) => !seen.has(normalize(i)))];
      void saveShopping(next);
      return next;
    });
  }, []);
  const remove = useCallback((item: string) =>
    setList((cur) => { const next = cur.filter((x) => normalize(x) !== normalize(item)); void saveShopping(next); return next; }), []);
  const clear = useCallback(() => persist([]), [persist]);

  return <ShoppingContext.Provider value={{ list, ready, add, remove, clear }}>{children}</ShoppingContext.Provider>;
}
export function useShopping(): Ctx {
  const c = React.use(ShoppingContext);
  if (!c) throw new Error("useShopping must be used within ShoppingProvider");
  return c;
}
