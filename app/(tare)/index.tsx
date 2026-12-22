import React, { useEffect, useRef, useState } from "react";
import { Text, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";
import { colors } from "@/theme/colors";
import { enterItem, fadeOut, layout } from "@/theme/motion";
import { haptics } from "@/components/haptics";
import { Card, Chip, Screen, Columns, SectionLabel, LinkText, HeroCard, PrimaryButton, PressableScale } from "@/components/ui";
import { loadPrices, rememberPrice } from "@/store/storage";
import { useShopping } from "@/components/shopping-provider";

interface Line { id: number; item: string; price: number }

export default function Tare() {
  const [store, setStore] = useState("My Store");
  const [item, setItem] = useState("");
  const [price, setPrice] = useState("");
  const [cart, setCart] = useState<Line[]>([]);
  const [known, setKnown] = useState<{ [k: string]: number }>({});
  const nextId = useRef(1);
  const shopping = useShopping();

  // Debounced: don't hit storage on every keystroke of the store name.
  useEffect(() => {
    const t = setTimeout(() => { loadPrices().then((p) => setKnown(p[store] || {})).catch(() => {}); }, 250);
    return () => clearTimeout(t);
  }, [store]);

  const total = cart.reduce((sum, l) => sum + l.price, 0);
  const remembered = known[item.trim().toLowerCase()];

  const addLine = () => {
    const name = item.trim();
    if (!name) return;
    const typed = parseFloat(price);
    const p = !isNaN(typed) ? typed : remembered || 0;
    haptics.tap();
    setCart((c) => [...c, { id: nextId.current++, item: name, price: p }]);
    if (!isNaN(typed) && typed > 0) {
      void rememberPrice(store, name.toLowerCase(), typed);
      setKnown((k) => ({ ...k, [name.toLowerCase()]: typed }));
    }
    setItem(""); setPrice("");
  };

  const entry = (
    <View style={{ gap: 12 }}>
      {shopping.list.length > 0 && (
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontSize: 15, fontWeight: "800", color: colors.label }}>🧾 Shopping list ({shopping.list.length})</Text>
            <LinkText title="Clear" onPress={() => { haptics.warn(); shopping.clear(); }} />
          </View>
          <Animated.View layout={layout} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {shopping.list.map((s) => (
              <Chip key={s} animated tone="soft" label={`${s}  →`} accessibilityLabel={`Grab ${s}`}
                onPress={() => { setItem(s); shopping.remove(s); }} />
            ))}
          </Animated.View>
          <Text style={{ color: colors.secondaryLabel, fontSize: 12 }}>Tap to drop into the item field as you grab it.</Text>
        </Card>
      )}

      <Card style={{ gap: 10 }}>
        <TextInput style={inputStyle} value={store} onChangeText={setStore}
          placeholder="Store name" placeholderTextColor={colors.secondaryLabel as string} accessibilityLabel="Store name" />
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <TextInput style={[inputStyle, { flex: 2, minWidth: 0 }]} value={item} onChangeText={setItem} autoCapitalize="none"
            placeholder="Item" placeholderTextColor={colors.secondaryLabel as string} onSubmitEditing={addLine} accessibilityLabel="Item" />
          <TextInput style={[inputStyle, { flex: 1, minWidth: 0 }]} value={price} onChangeText={setPrice}
            placeholder={remembered ? `$${remembered.toFixed(2)}` : "$"} placeholderTextColor={colors.secondaryLabel as string}
            keyboardType="decimal-pad" onSubmitEditing={addLine} accessibilityLabel="Price" />
        </View>
        {remembered != null && !price && (
          <Text style={{ color: colors.good, fontSize: 13, fontWeight: "600" }}>
            Last time at {store}: ${remembered.toFixed(2)} — leave price blank to use it.
          </Text>
        )}
        <PrimaryButton title="Add to cart" disabled={!item.trim()} onPress={addLine} />
      </Card>
    </View>
  );

  const totals = (
    <View style={{ gap: 12 }}>
      <HeroCard tone="sunrise" header={
        <>
          <Text style={{ color: "rgba(255,255,255,0.9)", fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.8, fontSize: 12 }}>
            Running total
          </Text>
          <Text selectable style={{ fontSize: 48, fontWeight: "900", color: colors.onAccent, fontVariant: ["tabular-nums"], letterSpacing: -1 }}>
            ${total.toFixed(2)}
          </Text>
          <Text style={{ color: "rgba(255,255,255,0.9)", fontVariant: ["tabular-nums"] }}>
            {cart.length} {cart.length === 1 ? "item" : "items"}
          </Text>
        </>
      } />

      {cart.length > 0 && (
        <Card style={{ paddingVertical: 6 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: 8 }}>
            <SectionLabel>Cart</SectionLabel>
            <LinkText title="Start over" muted onPress={() => { haptics.warn(); setCart([]); }} />
          </View>
          <Animated.View layout={layout}>
            {cart.map((l, i) => (
              <Animated.View key={l.id} entering={enterItem(0)} exiting={fadeOut} layout={layout}>
                <PressableScale
                  scaleTo={0.98}
                  onPress={() => { haptics.tap(); setCart((c) => c.filter((x) => x.id !== l.id)); }}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${l.item}, $${l.price.toFixed(2)}`}
                  style={{
                    flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12,
                    borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.separator,
                  }}
                >
                  <Text selectable style={{ fontSize: 16, color: colors.label, flex: 1 }}>{l.item}</Text>
                  <Text selectable style={{ fontSize: 16, color: colors.label, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
                    ${l.price.toFixed(2)}
                  </Text>
                  <Text style={{ color: colors.secondaryLabel, marginLeft: 12 }}>✕</Text>
                </PressableScale>
              </Animated.View>
            ))}
          </Animated.View>
        </Card>
      )}
    </View>
  );

  return (
    <Screen>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        Tap items in as you shelf them. Know the damage before the register.
      </Text>
      <Columns leftWidth={0.5} left={entry} right={totals} />
    </Screen>
  );
}

const inputStyle = { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.separator, borderRadius: 14, borderCurve: "continuous" as const, padding: 13, fontSize: 16, color: colors.label };
