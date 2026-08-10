import React, { useEffect, useMemo, useState } from "react";
import { Text, ScrollView, View, Pressable } from "react-native";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { usePantry } from "@/components/pantry-provider";
import { useRecipes } from "@/components/recipes-provider";
import { useShopping } from "@/components/shopping-provider";
import { planMeals } from "@/domain/plan";
import { useItAll } from "@/domain/combo";
import { loadPlanSettings, savePlanSettings } from "@/store/storage";
import { colors } from "@/theme/colors";
import { Card, Chip, PrimaryButton } from "@/components/ui";

function haptic() { if (process.env.EXPO_OS === "ios") void Haptics.selectionAsync(); }

export default function Plan() {
  const { pantry } = usePantry();
  const { recipes } = useRecipes();
  const shopping = useShopping();
  const [nights, setNights] = useState(3);
  useEffect(() => { loadPlanSettings().then((p) => setNights(p.nights)); }, []);
  const setNightsPersist = (n: number) => { setNights(n); void savePlanSettings({ nights: n }); };

  const plan = useMemo(() => planMeals(pantry, recipes, nights), [pantry, recipes, nights]);
  const combo = useMemo(() => useItAll(pantry, recipes, 3), [pantry, recipes]);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 56 }}>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        A few nights built from what you already have. Items you're short on collect into one list.
      </Text>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text style={{ color: colors.secondaryLabel, fontWeight: "600" }}>Nights</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[2, 3, 4, 5].map((n) => (
            <Pressable key={n} onPress={() => { haptic(); setNightsPersist(n); }}>
              <Chip label={`${n}`} tone={nights === n ? "accent" : "default"} />
            </Pressable>
          ))}
        </View>
      </View>

      {plan.nights.length === 0 ? (
        <Text style={{ color: colors.secondaryLabel, fontSize: 16 }}>
          Not enough in the pantry to plan yet — add a few staples and come back.
        </Text>
      ) : (
        plan.nights.map((night, i) => (
          <Animated.View key={night.recipe.id} entering={FadeInDown.delay(i * 50)} layout={LinearTransition}>
            <Card>
              <Text style={{ color: colors.secondaryLabel, fontWeight: "700", fontSize: 12, textTransform: "uppercase", letterSpacing: 0.5 }}>
                Night {i + 1}
              </Text>
              <Text selectable style={{ fontSize: 20, fontWeight: "800", color: colors.label, marginTop: 2 }}>
                {night.recipe.title}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                <Chip label={`${night.recipe.minutes} min`} />
                {night.makeable
                  ? <Chip label="have everything" />
                  : <Chip label={`need: ${night.missing.join(", ")}`} tone="warn" />}
              </View>
            </Card>
          </Animated.View>
        ))
      )}

      {combo.combo.length > 0 && (
        <Card>
          <Text style={{ fontSize: 16, fontWeight: "800", color: colors.label }}>Use it all tonight</Text>
          <Text style={{ color: colors.secondaryLabel, fontSize: 13, marginTop: 4 }}>
            These together clear the most from your fridge ({combo.covered.length} items used
            {combo.leftover.length > 0 ? `, ${combo.leftover.length} left` : ""}).
          </Text>
          <View style={{ marginTop: 10, gap: 6 }}>
            {combo.combo.map((r) => (
              <Text key={r.id} selectable style={{ color: colors.label, fontSize: 15 }}>• {r.title}</Text>
            ))}
          </View>
        </Card>
      )}

      {plan.gaps.length > 0 && (
        <Card style={{ marginTop: 4 }}>
          <Text style={{ fontSize: 16, fontWeight: "800", color: colors.label }}>Shopping for this plan</Text>
          <Text selectable style={{ color: colors.secondaryLabel, marginTop: 6, lineHeight: 22 }}>
            {plan.gaps.join(" · ")}
          </Text>
          <View style={{ marginTop: 12 }}>
            <PrimaryButton title={`Add ${plan.gaps.length} to shopping list`}
              onPress={() => {
                if (process.env.EXPO_OS === "ios") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                shopping.add(plan.gaps);
              }} />
          </View>
        </Card>
      )}
    </ScrollView>
  );
}
