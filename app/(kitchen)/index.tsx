import React, { useMemo, useState } from "react";
import { Text, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";
import { colors } from "@/theme/colors";
import { enterItem, fadeIn } from "@/theme/motion";
import { Card, Screen, Grid, Segmented, EmptyState, Chip, SectionLabel } from "@/components/ui";
import { useShield } from "@/components/shield-provider";
import { ShieldBadge } from "@/components/shield-badge";
import { PRODUCE } from "@/data/produce";
import { findSwaps, suggestSwapKeys, swapKeys } from "@/domain/swap";
import { reverseScale } from "@/domain/convert";
import { RECIPES } from "@/data/recipes";

export default function Kitchen() {
  const [tab, setTab] = useState<"ripe" | "swap">("ripe");
  return (
    <Screen>
      <Segmented
        accessibilityLabel="Kitchen tool"
        options={[{ label: "🥑 Ripe", value: "ripe" }, { label: "🔁 Swap", value: "swap" }]}
        value={tab}
        onChange={(v) => setTab(v as "ripe" | "swap")}
      />
      {tab === "ripe" ? <Ripe key="ripe" /> : <Swap key="swap" />}
    </Screen>
  );
}

function Ripe() {
  const [q, setQ] = useState("");
  const list = PRODUCE.filter((p) => p.name.includes(q.trim().toLowerCase()));
  return (
    <Animated.View entering={fadeIn} style={{ gap: 12 }}>
      <TextInput style={inputStyle} value={q} onChangeText={setQ} autoCapitalize="none" accessibilityLabel="Search produce"
        placeholder="avocado, mango, tomato…" placeholderTextColor={colors.secondaryLabel as string} />
      {list.length === 0 && (
        <EmptyState emoji="🍐" title="Not in the guide yet" body={`No ripeness notes for “${q.trim()}”. Try a different spelling.`} />
      )}
      <Grid max={2}>
      {list.map((p, i) => (
        <Animated.View key={p.name} entering={enterItem(i)}>
        <Card>
          <Text selectable style={titleStyle}>{p.name}</Text>
          <Text selectable style={rowStyle}><Text style={kStyle}>Ripe when  </Text>{p.ripeSigns}</Text>
          <Text selectable style={rowStyle}><Text style={kStyle}>Ripen faster  </Text>{p.ripenFaster}</Text>
          <Text selectable style={rowStyle}><Text style={kStyle}>Store  </Text>{p.storage}</Text>
          <Text selectable style={rowStyle}><Text style={kStyle}>Keeps ~  </Text>{p.shelfLifeDays} days</Text>
        </Card>
        </Animated.View>
      ))}
      </Grid>
    </Animated.View>
  );
}

function Swap() {
  const [q, setQ] = useState("");
  const { swapVerdict } = useShield();
  const swaps = useMemo(() => (q.trim() ? findSwaps(q) : []), [q]);
  const shown = swaps.map((sw) => ({ sw, verdict: swapVerdict(sw) })).filter((s) => s.verdict.status !== "avoid");
  const hidden = swaps.length - shown.length;
  const suggestions = useMemo(() => (swaps.length ? [] : suggestSwapKeys(q)), [q, swaps.length]);
  const all = useMemo(() => swapKeys(), []);
  const demoRecipe = RECIPES.find((r) => r.id === "carbonara")!;
  const demo = reverseScale(demoRecipe, "pasta", 300, "g");

  return (
    <Animated.View entering={fadeIn} style={{ gap: 12 }}>
      <TextInput style={inputStyle} value={q} onChangeText={setQ} autoCapitalize="none" accessibilityLabel="Ingredient you're out of"
        placeholder="out of… buttermilk, egg, butter…" placeholderTextColor={colors.secondaryLabel as string} />
      {suggestions.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {suggestions.map((k) => <Chip key={k} tone="soft" label={k} onPress={() => setQ(k)} />)}
        </View>
      )}
      {q.trim() !== "" && swaps.length === 0 && suggestions.length === 0 && (
        <EmptyState emoji="🔁" title="No swap on file yet"
          body={`Nothing for “${q.trim()}” yet. Galley knows ${all.length} ingredients; browse them below.`} />
      )}
      {hidden > 0 && (
        <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
          🛡 {hidden === 1 ? "1 swap is" : `${hidden} swaps are`} hidden because of your shield.
        </Text>
      )}
      {shown.map(({ sw, verdict }, i) => (
        <Animated.View key={`${sw.sub}-${i}`} entering={enterItem(i)}>
        <Card>
          <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
            <Text selectable style={[titleStyle, { flex: 1 }]}>Use {sw.sub}</Text>
            <ShieldBadge title={sw.sub} verdict={verdict} />
          </View>
          <Text selectable style={rowStyle}>{sw.ratio}</Text>
          {sw.note ? <Text selectable style={{ color: colors.secondaryLabel, fontSize: 15, marginTop: 4 }}>{sw.note}</Text> : null}
        </Card>
        </Animated.View>
      ))}
      {swaps.length === 0 && (
        <View style={{ gap: 8 }}>
          <SectionLabel>Browse {all.length} ingredients</SectionLabel>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {all.map((k) => <Chip key={k} label={k} onPress={() => setQ(k)} />)}
          </View>
        </View>
      )}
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
const kStyle = { fontWeight: "700" as const, color: colors.accent };
