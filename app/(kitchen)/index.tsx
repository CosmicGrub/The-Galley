import React, { useMemo, useState } from "react";
import { Text, TextInput, ScrollView, View, Pressable } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { colors } from "@/theme/colors";
import { Card, Chip } from "@/components/ui";
import { PRODUCE } from "@/data/produce";
import { findSwaps } from "@/domain/swap";
import { reverseScale } from "@/domain/convert";
import { RECIPES } from "@/data/recipes";

export default function Kitchen() {
  const [tab, setTab] = useState<"ripe" | "swap">("ripe");
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 48 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable onPress={() => setTab("ripe")}>
          <Chip label="Ripe" tone={tab === "ripe" ? "accent" : "default"} />
        </Pressable>
        <Pressable onPress={() => setTab("swap")}>
          <Chip label="Swap" tone={tab === "swap" ? "accent" : "default"} />
        </Pressable>
      </View>
      {tab === "ripe" ? <Ripe /> : <Swap />}
    </ScrollView>
  );
}

function Ripe() {
  const [q, setQ] = useState("");
  const list = PRODUCE.filter((p) => p.name.includes(q.trim().toLowerCase()));
  return (
    <Animated.View entering={FadeIn} style={{ gap: 12 }}>
      <TextInput style={inputStyle} value={q} onChangeText={setQ}
        placeholder="avocado, mango, tomato…" placeholderTextColor={colors.secondaryLabel as string} />
      {list.map((p) => (
        <Card key={p.name}>
          <Text selectable style={titleStyle}>{p.name}</Text>
          <Text selectable style={rowStyle}><Text style={kStyle}>Ripe when  </Text>{p.ripeSigns}</Text>
          <Text selectable style={rowStyle}><Text style={kStyle}>Ripen faster  </Text>{p.ripenFaster}</Text>
          <Text selectable style={rowStyle}><Text style={kStyle}>Store  </Text>{p.storage}</Text>
          <Text selectable style={rowStyle}><Text style={kStyle}>Keeps ~  </Text>{p.shelfLifeDays} days</Text>
        </Card>
      ))}
    </Animated.View>
  );
}

function Swap() {
  const [q, setQ] = useState("");
  const swaps = useMemo(() => (q.trim() ? findSwaps(q) : []), [q]);
  const demoRecipe = RECIPES.find((r) => r.id === "carbonara")!;
  const demo = reverseScale(demoRecipe, "pasta", 300, "g");

  return (
    <Animated.View entering={FadeIn} style={{ gap: 12 }}>
      <TextInput style={inputStyle} value={q} onChangeText={setQ}
        placeholder="out of… buttermilk, egg, butter…" placeholderTextColor={colors.secondaryLabel as string} />
      {q.trim() !== "" && swaps.length === 0 && (
        <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>No substitution on file yet.</Text>
      )}
      {swaps.map((sw, i) => (
        <Card key={i}>
          <Text selectable style={titleStyle}>Use {sw.sub}</Text>
          <Text selectable style={rowStyle}>{sw.ratio}</Text>
          {sw.note ? <Text selectable style={{ color: colors.secondaryLabel, fontSize: 15, marginTop: 4 }}>{sw.note}</Text> : null}
        </Card>
      ))}
      {q.trim() === "" && demo && (
        <Card>
          <Text style={kStyle}>Reverse-scale</Text>
          <Text selectable style={rowStyle}>
            Only have 300g pasta? Carbonara scales ×{demo.factor} → serves {demo.recipe.servings}.
          </Text>
        </Card>
      )}
    </Animated.View>
  );
}

const inputStyle = { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.separator, borderRadius: 12, borderCurve: "continuous" as const, padding: 13, fontSize: 16, color: colors.label };
const titleStyle = { fontSize: 20, fontWeight: "800" as const, color: colors.label, marginBottom: 6, textTransform: "capitalize" as const };
const rowStyle = { fontSize: 16, color: colors.label, lineHeight: 24, marginBottom: 3 };
const kStyle = { fontWeight: "700" as const, color: colors.secondaryLabel };
