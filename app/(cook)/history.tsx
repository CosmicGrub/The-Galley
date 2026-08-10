// Cook History (Round 2) — every recipe ever cooked, most-recent-first: cook
// count, up to 3 recent dates, latest rating + notes, a photo thumbnail (or a
// plain placeholder). Reached via a header button on Cook (mirrors Shield's
// Pantry-header entry point from Round 1). See
// docs/superpowers/specs/2026-08-10-cook-journal-design.md ("UI" — History).
import React from "react";
import { Text, View, ScrollView, Image, ActivityIndicator } from "react-native";
import { useJournal } from "@/components/journal-provider";
import { useRecipes } from "@/components/recipes-provider";
import { allCookedRecipeIds, entriesFor, timesCooked } from "@/domain/cookjournal";
import { colors } from "@/theme/colors";
import { Card } from "@/components/ui";

function formatDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function History() {
  const { journal, ready } = useJournal();
  const { recipes } = useRecipes();

  if (!ready) {
    return (
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20 }}>
        <ActivityIndicator color={colors.accent} />
      </ScrollView>
    );
  }

  const recipeIds = allCookedRecipeIds(journal);

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 48 }}>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        Everything you've logged from Cook, most recent first.
      </Text>

      {recipeIds.length === 0 ? (
        <Text style={{ color: colors.secondaryLabel, fontSize: 16, marginTop: 8 }}>
          Nothing logged yet — cook something and it'll show up here.
        </Text>
      ) : (
        recipeIds.map((recipeId) => {
          const entries = entriesFor(journal, recipeId);
          const latest = entries[0];
          // recipeTitle is captured at log time so a since-edited/removed
          // recipe still shows a readable title here (per JournalEntry's
          // own field comment in domain/cookjournal.ts).
          const title = recipes.find((r) => r.id === recipeId)?.title ?? latest.recipeTitle;
          const count = timesCooked(journal, recipeId);
          const recentDates = entries.slice(0, 3).map((e) => formatDate(e.cookedAt));

          return (
            <Card key={recipeId} style={{ flexDirection: "row", gap: 14 }}>
              {latest.photoUri ? (
                <Image source={{ uri: latest.photoUri }} style={{ width: 64, height: 64, borderRadius: 10 }} resizeMode="cover" />
              ) : (
                <View style={{ width: 64, height: 64, borderRadius: 10, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.separator }} />
              )}
              <View style={{ flex: 1, gap: 4 }}>
                <Text selectable style={{ fontSize: 17, fontWeight: "800", color: colors.label }}>{title}</Text>
                <Text style={{ color: colors.secondaryLabel, fontSize: 13 }}>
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
          );
        })
      )}
    </ScrollView>
  );
}
