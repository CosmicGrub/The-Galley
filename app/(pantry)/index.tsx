import React, { useState } from "react";
import { Text, TextInput, ScrollView, View, Pressable } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Link } from "expo-router";
import { usePantry } from "@/components/pantry-provider";
import { isPerishable } from "@/domain/shelflife";
import { colors } from "@/theme/colors";
import { Chip, PrimaryButton } from "@/components/ui";

const UNITS = ["count", "g", "ml", "cup", "tbsp"];
const COMMON = ["egg", "pasta", "rice", "garlic", "onion", "butter", "cheese",
  "canned tomatoes", "chickpeas", "bacon", "green onion", "lemon"];

function daysLeft(expiresAt?: number): number | null {
  if (expiresAt == null) return null;
  return Math.ceil((expiresAt - Date.now()) / 86400000);
}

export default function Pantry() {
  const { pantry, add, remove } = usePantry();
  const [text, setText] = useState("");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState<string | null>(null);

  const addItem = (name: string) => {
    if (!name.trim()) return;
    if (process.env.EXPO_OS === "ios") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const n = parseFloat(qty);
    const opts = !isNaN(n) ? { qty: n, unit: (unit as any) ?? "count" } : undefined;
    add(name, opts); // provider auto-fills expiry from the shelf-life table when known
    setQty(""); setUnit(null);
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 48 }}>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        Everything Cook reads from. Perishables get an expiry date automatically. Tap an item to remove it.
      </Text>

      <View style={{ flexDirection: "row", gap: 18 }}>
        <Link href="/shield" asChild>
          <Pressable>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>Allergen Shield →</Text>
          </Pressable>
        </Link>
        <Link href="/label-check" asChild>
          <Pressable>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>Check a label →</Text>
          </Pressable>
        </Link>
      </View>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput
          style={[inputStyle, { flex: 1 }]}
          placeholder="Add an ingredient…"
          placeholderTextColor={colors.secondaryLabel as string}
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => { addItem(text); setText(""); }}
          returnKeyType="done"
        />
        <Link href="/scan" asChild>
          <Pressable accessibilityRole="button" style={scanBtn}>
            <Text style={{ color: colors.onAccent, fontWeight: "700" }}>Scan</Text>
          </Pressable>
        </Link>
      </View>
      <PrimaryButton title="Add" onPress={() => { addItem(text); setText(""); }} />

      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <Text style={{ color: colors.secondaryLabel, fontWeight: "600", fontSize: 13 }}>Amount (optional)</Text>
        <TextInput
          style={[inputStyle, { width: 70, paddingVertical: 8 }]}
          placeholder="qty" placeholderTextColor={colors.secondaryLabel as string}
          value={qty} onChangeText={setQty} keyboardType="decimal-pad"
        />
        {UNITS.map((u) => (
          <Pressable key={u} onPress={() => setUnit(unit === u ? null : u)}>
            <Chip label={u} tone={unit === u ? "accent" : "default"} />
          </Pressable>
        ))}
      </View>

      <Text style={sectionStyle}>Quick add</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {COMMON.filter((c) => !pantry.some((p) => p.name === c)).map((c) => (
          <Chip key={c} label={`+ ${c}`} onPress={() => addItem(c)} />
        ))}
      </View>

      <Text style={sectionStyle}>In your pantry ({pantry.length})</Text>
      <Animated.View layout={LinearTransition} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {pantry.map((p) => {
          const d = daysLeft(p.expiresAt);
          const expiringSoon = d != null && d <= 3;
          const label = d != null ? `${p.name}  ·  ${d <= 0 ? "use now" : `${d}d`}  ✕` : `${p.name}  ✕`;
          return (
            <Pressable key={p.name} onPress={() => remove(p.name)}>
              <Chip label={label} tone={expiringSoon ? "warn" : "accent"} />
            </Pressable>
          );
        })}
      </Animated.View>
    </ScrollView>
  );
}

const inputStyle = { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.separator, borderRadius: 12, borderCurve: "continuous" as const, padding: 14, fontSize: 16, color: colors.label };
const scanBtn = { backgroundColor: colors.accent, paddingHorizontal: 18, justifyContent: "center" as const, borderRadius: 12, borderCurve: "continuous" as const };
const sectionStyle = { marginTop: 14, fontSize: 13, fontWeight: "700" as const, color: colors.secondaryLabel, textTransform: "uppercase" as const, letterSpacing: 0.5 };
