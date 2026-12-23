import { PlusGate } from "@/components/plus-gate";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { usePantry } from "@/components/pantry-provider";
import { useRecipes } from "@/components/recipes-provider";
import { useShopping } from "@/components/shopping-provider";
import { useShield } from "@/components/shield-provider";
import { ShieldBadge } from "@/components/shield-badge";
import { planMeals } from "@/domain/plan";
import { useItAll } from "@/domain/combo";
import { normalize } from "@/domain/normalize";
import { loadPlanSettings, savePlanSettings } from "@/store/storage";
import { colors } from "@/theme/colors";
import { enterItem, layout } from "@/theme/motion";
import { haptics } from "@/components/haptics";
import { Card, Chip, PrimaryButton, Screen, Grid, Segmented, SectionLabel, HeroCard, EmptyState, SkeletonCard } from "@/components/ui";

export default function PlanScreen() {
  return <PlusGate feature="plan"><Plan /></PlusGate>;
}

function Plan() {
  const { pantry, ready } = usePantry();
  const { recipes } = useRecipes();
  const shopping = useShopping();
  const { verdict, status: shieldStatus } = useShield();
  const [nights, setNights] = useState(3);
  // Don't let the async settings load clobber a choice the user already made.
  const touched = useRef(false);
  useEffect(() => {
    loadPlanSettings()
      .then((p) => { if (!touched.current) setNights(p.nights); })
      .catch(() => {});
  }, []);
  const setNightsPersist = (n: number) => { touched.current = true; setNights(n); void savePlanSettings({ nights: n }); };

  // Same rule as Cook: recipes the shield says to avoid are never suggested.
  const allowed = useMemo(() => recipes.filter((r) => verdict(r).status !== "avoid"), [recipes, verdict]);
  const plan = useMemo(() => planMeals(pantry, allowed, nights), [pantry, allowed, nights]);
  const combo = useMemo(() => useItAll(pantry, allowed, 3), [pantry, allowed]);
  // Derived, not stored: if the list is cleared in Tare or the gaps change,
  // the button comes back on its own.
  const added = useMemo(() => {
    if (plan.gaps.length === 0) return false;
    const have = new Set(shopping.list.map((x) => normalize(x)));
    return plan.gaps.every((g) => have.has(normalize(g)));
  }, [plan.gaps, shopping.list]);

  if (!ready || shieldStatus === "loading") return <Screen><SkeletonCard lines={3} /><SkeletonCard lines={3} /></Screen>;

  return (
    <Screen>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        A few nights built from what you already have. Items you're short on collect into one list.
      </Text>

      <Segmented
        accessibilityLabel="Number of nights"
        options={[2, 3, 4, 5].map((n) => ({ label: `${n} nights`, value: n }))}
        value={nights}
        onChange={setNightsPersist}
      />

      {plan.nights.length === 0 ? (
        <EmptyState emoji="🗓" title="Not enough to plan yet"
          body="Add a few staples to your pantry and come back — Galley will build your nights from what you have." />
      ) : (
        <Grid>
          {plan.nights.map((night, i) => (
            <Animated.View key={`${nights}-${night.recipe.id}`} entering={enterItem(i)} layout={layout}>
              <Card style={{ gap: 6, minHeight: 128 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.accentWash }}>
                    <Text style={{ color: colors.accent, fontWeight: "900", fontSize: 12, letterSpacing: 0.6, fontVariant: ["tabular-nums"] }}>
                      NIGHT {i + 1}
                    </Text>
                  </View>
                  <Text style={{ color: colors.secondaryLabel, fontSize: 13, fontVariant: ["tabular-nums"] }}>⏱ {night.recipe.minutes} min</Text>
                </View>
                <Text selectable style={{ fontSize: 20, fontWeight: "800", color: colors.label }}>
                  {night.recipe.title}
                </Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 2 }}>
                  {night.makeable
                    ? <Chip label="✓ have everything" tone="good" />
                    : <Chip label={`need: ${night.missing.join(", ")}`} tone="warn" />}
                  <ShieldBadge title={night.recipe.title} verdict={verdict(night.recipe)} />
                </View>
              </Card>
            </Animated.View>
          ))}
        </Grid>
      )}

      {combo.combo.length > 0 && (
        <Animated.View entering={enterItem(plan.nights.length)}>
          <HeroCard tone="herb" header={
            <>
              <Text style={{ fontSize: 18, fontWeight: "900", color: colors.onAccent }}>Use it all tonight</Text>
              <Text style={{ color: "rgba(255,255,255,0.9)", fontSize: 14 }}>
                These together clear the most from your fridge ({combo.covered.length} items used
                {combo.leftover.length > 0 ? `, ${combo.leftover.length} left` : ""}).
              </Text>
            </>
          }>
            <View style={{ gap: 8 }}>
              {combo.combo.map((r) => (
                <View key={r.id} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  <Text selectable style={{ color: colors.label, fontSize: 16, fontWeight: "600", flex: 1 }}>🍳 {r.title}</Text>
                  <ShieldBadge title={r.title} verdict={verdict(r)} />
                </View>
              ))}
            </View>
          </HeroCard>
        </Animated.View>
      )}

      {plan.gaps.length > 0 && (
        <Card style={{ gap: 10 }}>
          <SectionLabel>Shopping for this plan</SectionLabel>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {plan.gaps.map((g) => <Chip key={g} label={g} />)}
          </View>
          <PrimaryButton
            title={added ? "✓ Added to your list" : `Add ${plan.gaps.length} to shopping list`}
            disabled={added}
            onPress={() => { haptics.success(); shopping.add(plan.gaps); }}
          />
        </Card>
      )}
    </Screen>
  );
}
