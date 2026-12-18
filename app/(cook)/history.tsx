// Cook History (Round 2) — every recipe ever cooked, most-recent-first: cook
// count, up to 3 recent dates, latest rating + notes, a photo thumbnail (or a
// plain placeholder). Reached via a header button on Cook (mirrors Shield's
// Pantry-header entry point from Round 1). See
// docs/superpowers/specs/2026-08-10-cook-journal-design.md ("UI" — History).
import { PlusGate } from "@/components/plus-gate";
import React from "react";
import { Text, View, Image } from "react-native";
import Animated from "react-native-reanimated";
import { useJournal } from "@/components/journal-provider";
import { useRecipes } from "@/components/recipes-provider";
import { allCookedRecipeIds, entriesFor, timesCooked } from "@/domain/cookjournal";
import { colors } from "@/theme/colors";
import { enterItem } from "@/theme/motion";
import { Card, Screen, Grid, SkeletonCard, EmptyState } from "@/components/ui";

function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function HistoryScreen() {
  return <PlusGate feature="journal"><History /></PlusGate>;
}

function History() {
  const { journal, ready } = useJournal();
  const { recipes } = useRecipes();

  if (!ready) {
    return (
      <Screen>
        <SkeletonCard lines={2} />
        <SkeletonCard lines={2} />
      </Screen>
    );
  }

  const recipeIds = allCookedRecipeIds(journal);

  return (
    <Screen gap={12}>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        Everything you've logged from Cook, most recent first.
      </Text>

      {recipeIds.length === 0 ? (
        <EmptyState emoji="📓" title="Nothing logged yet" body="Cook something and it'll show up here, with your photo, rating and notes." />
      ) : (
        <Grid max={2}>
        {recipeIds.map((recipeId, i) => {
          const entries = entriesFor(journal, recipeId);
          const latest = entries[0];
          // recipeTitle is captured at log time so a since-edited/removed
          // recipe still shows a readable title here (per JournalEntry's
          // own field comment in domain/cookjournal.ts).
          const title = recipes.find((r) => r.id === recipeId)?.title ?? latest.recipeTitle;
          const count = timesCooked(journal, recipeId);
          const recentDates = entries.slice(0, 3).map((e) => formatDate(e.cookedAt));

          return (
            <Animated.View key={recipeId} entering={enterItem(i)}>
            <Card style={{ flexDirection: "row", gap: 14 }}>
              {latest.photoUri ? (
                <Image source={{ uri: latest.photoUri }} style={{ width: 72, height: 72, borderRadius: 14 }} resizeMode="cover" accessibilityLabel={`Photo of ${title}`} />
              ) : (
                <View style={{ width: 72, height: 72, borderRadius: 14, backgroundColor: colors.accentWash, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 28 }}>🍽</Text>
                </View>
              )}
              <View style={{ flex: 1, gap: 4 }}>
                <Text selectable style={{ fontSize: 17, fontWeight: "800", color: colors.label }}>{title}</Text>
                <Text style={{ color: colors.secondaryLabel, fontSize: 13, fontVariant: ["tabular-nums"] }}>
                  Cooked {count} {count === 1 ? "time" : "times"} · {recentDates.join(", ")}
                </Text>
                {latest.rating != null && (
                  <Text style={{ color: colors.accent, fontSize: 14, letterSpacing: 1 }}>
                    {"★".repeat(latest.rating)}{"☆".repeat(5 - latest.rating)}
                  </Text>
                )}
                {latest.notes ? (
                  <Text selectable numberOfLines={3} style={{ color: colors.label, fontSize: 14, lineHeight: 19 }}>
                    {latest.notes}
                  </Text>
                ) : null}
              </View>
            </Card>
            </Animated.View>
          );
        })}
        </Grid>
      )}
    </Screen>
  );
}
