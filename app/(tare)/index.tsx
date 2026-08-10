import React, { useEffect, useState } from "react";
import { Text, TextInput, ScrollView, View, Pressable } from "react-native";
import Animated, { LinearTransition, FadeIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { colors } from "@/theme/colors";
import { Card, Chip } from "@/components/ui";
import { loadPrices, rememberPrice } from "@/store/storage";
import { useShopping } from "@/components/shopping-provider";

interface Line { item: string; price: number }

export default function Tare() {
  const [store, setStore] = useState("My Store");
  const [item, setItem] = useState("");
  const [price, setPrice] = useState("");
  const [cart, setCart] = useState<Line[]>([]);
  const [known, setKnown] = useState<{ [k: string]: number }>({});
  const shopping = useShopping();

  useEffect(() => { loadPrices().then((p) => setKnown(p[store] || {})); }, [store]);

  const total = cart.reduce((sum, l) => sum + l.price, 0);

  const addLine = () => {
    const name = item.trim();
    if (!name) return;
    const typed = parseFloat(price);
    const p = !isNaN(typed) ? typed : known[name.toLowerCase()] || 0;
    if (process.env.EXPO_OS === "ios") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setCart((c) => [...c, { item: name, price: p }]);
    if (!isNaN(typed) && typed > 0) void rememberPrice(store, name.toLowerCase(), typed);
    setItem(""); setPrice("");
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 10, paddingBottom: 48 }}>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        Tap items in as you shelf them. Know the damage before the register.
      </Text>

      {shopping.list.length > 0 && (
        <Card>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ fontSize: 15, fontWeight: "800", color: colors.label }}>Shopping list ({shopping.list.length})</Text>
            <Pressable onPress={() => shopping.clear()}><Text style={{ color: colors.accent, fontWeight: "600" }}>Clear</Text></Pressable>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
            {shopping.list.map((s) => (
              <Pressable key={s} onPress={() => { setItem(s); shopping.remove(s); }}>
                <Chip label={`${s}  ✕`} />
              </Pressable>
            ))}
          </View>
          <Text style={{ color: colors.secondaryLabel, fontSize: 12, marginTop: 8 }}>Tap to drop into the item field as you grab it.</Text>
        </Card>
      )}

      <TextInput style={inputStyle} value={store} onChangeText={setStore}
        placeholder="Store name" placeholderTextColor={colors.secondaryLabel as string} />

      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <TextInput style={[inputStyle, { flex: 2 }]} value={item} onChangeText={setItem}
          placeholder="Item" placeholderTextColor={colors.secondaryLabel as string} onSubmitEditing={addLine} />
        <TextInput style={[inputStyle, { flex: 1 }]} value={price} onChangeText={setPrice}
          placeholder="$" placeholderTextColor={colors.secondaryLabel as string} keyboardType="decimal-pad" onSubmitEditing={addLine} />
        <Pressable onPress={addLine}><Chip label="Add" tone="accent" /></Pressable>
      </View>

      <Card style={{ marginTop: 8 }}>
        <Text style={{ color: colors.secondaryLabel, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, fontSize: 13 }}>
          Running total
        </Text>
        <Text selectable style={{ fontSize: 44, fontWeight: "800", color: colors.accent, fontVariant: ["tabular-nums"] }}>
          ${total.toFixed(2)}
        </Text>
        <Text style={{ color: colors.secondaryLabel, fontVariant: ["tabular-nums"] }}>{cart.length} items</Text>
      </Card>

      <Animated.View layout={LinearTransition} style={{ marginTop: 6 }}>
        {cart.map((l, i) => (
          <Animated.View key={i} entering={FadeIn}
            style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.separator }}>
            <Text selectable style={{ fontSize: 16, color: colors.label }}>{l.item}</Text>
            <Text selectable style={{ fontSize: 16, color: colors.label, fontWeight: "600", fontVariant: ["tabular-nums"] }}>
              ${l.price.toFixed(2)}
            </Text>
          </Animated.View>
        ))}
      </Animated.View>
    </ScrollView>
  );
}

const inputStyle = { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.separator, borderRadius: 12, borderCurve: "continuous" as const, padding: 13, fontSize: 16, color: colors.label };
