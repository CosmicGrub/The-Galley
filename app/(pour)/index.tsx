import React, { useMemo, useState } from "react";
import { Text, ScrollView, View, Pressable } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { matchRecipes, makeableNow } from "@/domain/matcher";
import { COCKTAILS } from "@/data/cocktails";
import { newItem } from "@/store/storage";
import { colors } from "@/theme/colors";
import { Card, Chip } from "@/components/ui";

const BOTTLES = ["gin", "vodka", "rum", "whiskey", "tequila", "campari",
  "sweet vermouth", "tonic water", "lemon", "lime", "sugar"];

export default function Pour() {
  const [bar, setBar] = useState<string[]>([]);
  const toggle = (b: string) => {
    if (process.env.EXPO_OS === "ios") void Haptics.selectionAsync();
    setBar((cur) => (cur.includes(b) ? cur.filter((x) => x !== b) : [...cur, b]));
  };

  const drinks = useMemo(() => {
    const items = bar.map((b) => newItem(b));
    return makeableNow(matchRecipes(items, COCKTAILS, { assumeStaples: true }));
  }, [bar]);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 48 }}>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        What's on your bar? I'll show only drinks you can fully make.
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {BOTTLES.map((b) => (
          <Pressable key={b} onPress={() => toggle(b)}>
            <Chip label={b} tone={bar.includes(b) ? "accent" : "default"} />
          </Pressable>
        ))}
      </View>

      <Text style={{ marginTop: 8, fontSize: 13, fontWeight: "700", color: colors.secondaryLabel, textTransform: "uppercase", letterSpacing: 0.5 }}>
        You can make ({drinks.length})
      </Text>
      {drinks.length === 0 && (
        <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>Pick a few bottles above.</Text>
      )}
      {drinks.map((d, idx) => (
        <Animated.View key={d.recipe.id} entering={FadeInDown.delay(idx * 40)}>
          <Card>
            <Text selectable style={{ fontSize: 20, fontWeight: "800", color: colors.label, marginBottom: 6 }}>
              {d.recipe.title}
            </Text>
            {d.recipe.ingredients.map((i, k) => (
              <Text key={k} selectable style={{ color: colors.label, fontSize: 16, lineHeight: 24 }}>
                {"\u2022 "}{i.qty ? `${i.qty}${i.unit && i.unit !== "count" ? i.unit : ""} ` : ""}{i.name}
              </Text>
            ))}
          </Card>
        </Animated.View>
      ))}
    </ScrollView>
  );
}
