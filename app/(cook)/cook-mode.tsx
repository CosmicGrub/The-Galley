// Cook Mode — step-by-step guided cooking (Round 2). A full-screen modal
// route reached from a "Start Cooking" button on Cook's recipe card (that
// button lives in app/(cook)/index.tsx, wired by a later step). One step at
// a time with Back/Next, an optional per-step countdown timer when
// parseStepTimer() finds a duration in the step text, and a "Done" action on
// the last step. See docs/superpowers/specs/2026-08-10-cook-journal-design.md
// ("UI" — Cook Mode).
//
// Exiting early (the ✕ Close control, available at every step) navigates
// back without calling made() or logging anything — abandoning mid-recipe
// must log nothing, matching the reference app's behavior described in the
// spec's context section. Only reaching the last step and tapping "Done"
// calls made() and hands off to /post-cook for the optional photo/rating/
// journal-logging flow (built in a parallel step; not this file's concern).

import React, { useEffect, useMemo, useState } from "react";
import { Text, View, Pressable, ScrollView, ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { usePantry } from "@/components/pantry-provider";
import { useRecipes } from "@/components/recipes-provider";
import { parseStepTimer } from "@/domain/cookjournal";
import { colors } from "@/theme/colors";
import { PrimaryButton } from "@/components/ui";

function haptic() { if (process.env.EXPO_OS === "ios") void Haptics.selectionAsync(); }

export default function CookMode() {
  const router = useRouter();
  const { recipeId } = useLocalSearchParams<{ recipeId?: string }>();
  const id = Array.isArray(recipeId) ? recipeId[0] : recipeId;

  const { recipes, ready } = useRecipes();
  const { made } = usePantry();

  const [index, setIndex] = useState(0);
  const [finishing, setFinishing] = useState(false);

  const recipe = useMemo(() => recipes.find((r) => r.id === id), [recipes, id]);

  // A route instance can in principle be reused for a different recipeId
  // (expo-router doesn't remount on param changes) — reset to the first step
  // whenever the id this screen is showing changes.
  useEffect(() => { setIndex(0); setFinishing(false); }, [id]);

  const close = () => { haptic(); router.back(); };

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const steps = recipe?.steps ?? [];

  if (!recipe || steps.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, padding: 20, gap: 18, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ color: colors.label, fontSize: 17, textAlign: "center" }}>
          {recipe ? "This recipe doesn't have any steps to walk through." : "Couldn't find that recipe."}
        </Text>
        <PrimaryButton title="Close" onPress={close} />
      </View>
    );
  }

  const isLast = index === steps.length - 1;
  const step = steps[index];
  const timerSeconds = parseStepTimer(step);

  const goNext = () => { haptic(); setIndex((i) => Math.min(steps.length - 1, i + 1)); };
  const goBack = () => { haptic(); setIndex((i) => Math.max(0, i - 1)); };

  // Mirrors the instant "✓ I made this" button on Cook's recipe card exactly
  // (same made() call, same success haptic) — Cook Mode's last step is a
  // second entry point onto the same pantry-deduction path, per the spec's
  // "Data flow" section. logCook() is deliberately NOT called here; /post-cook
  // owns the optional photo/rating flow and the journal write.
  const finish = () => {
    if (finishing) return;
    setFinishing(true);
    if (process.env.EXPO_OS === "ios") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    made(recipe);
    router.push({ pathname: "/post-cook", params: { recipeId: recipe.id } });
  };

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ flexGrow: 1, padding: 20, paddingBottom: 36, gap: 24 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close cook mode">
          <Text style={{ color: colors.secondaryLabel, fontSize: 17, fontWeight: "600" }}>✕ Close</Text>
        </Pressable>
        <Text style={{ color: colors.secondaryLabel, fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
          Step {index + 1} of {steps.length}
        </Text>
      </View>

      <View style={{ flex: 1, justifyContent: "center", gap: 20 }}>
        <Text selectable style={{ color: colors.secondaryLabel, fontSize: 15, fontWeight: "700", textAlign: "center" }}>
          {recipe.title}
        </Text>
        <Text selectable style={{ color: colors.label, fontSize: 26, lineHeight: 36, fontWeight: "600", textAlign: "center" }}>
          {step}
        </Text>
        {timerSeconds != null && (
          <View style={{ alignItems: "center" }}>
            {/* Keyed on the step index so its own start/stop state resets
                whenever the visible step changes, instead of hand-rolling a
                reset effect. */}
            <StepTimer key={index} seconds={timerSeconds} />
          </View>
        )}
      </View>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <Pressable
          onPress={goBack}
          disabled={index === 0}
          accessibilityRole="button"
          accessibilityLabel="Previous step"
          style={{
            flex: 1, paddingVertical: 15, borderRadius: 14, borderCurve: "continuous",
            borderWidth: 1, borderColor: colors.separator, alignItems: "center",
            opacity: index === 0 ? 0.4 : 1,
          }}
        >
          <Text style={{ color: colors.label, fontWeight: "700", fontSize: 16 }}>Back</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          {isLast ? (
            <PrimaryButton title="Done" onPress={finish} disabled={finishing} />
          ) : (
            <PrimaryButton title="Next" onPress={goNext} />
          )}
        </View>
      </View>
    </ScrollView>
  );
}

// A per-step countdown timer chip. Only rendered when parseStepTimer() found
// a duration in the current step's text. A plain setInterval countdown is
// enough here — there's no existing timer precedent in this codebase to
// match, per the design spec.
function StepTimer({ seconds }: { seconds: number }) {
  const [remaining, setRemaining] = useState(seconds);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setRemaining((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [running]);

  // Auto-stop (and a completion buzz) once the countdown hits zero, instead
  // of quietly ticking at 00:00.
  useEffect(() => {
    if (running && remaining === 0) {
      setRunning(false);
      if (process.env.EXPO_OS === "ios") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, [running, remaining]);

  const toggle = () => {
    haptic();
    if (!running && remaining === 0) setRemaining(seconds); // restart after finishing
    setRunning((r) => !r);
  };

  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={`Step timer, ${mm} minutes ${ss} seconds remaining. ${running ? "Stop" : "Start"}.`}
      style={{
        flexDirection: "row", alignItems: "center", gap: 10, alignSelf: "center",
        paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, borderCurve: "continuous",
        borderWidth: 1, borderColor: colors.separator,
        backgroundColor: running ? colors.accent : colors.card,
      }}
    >
      <Text style={{ color: running ? colors.onAccent : colors.label, fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"] }}>
        ⏱ {mm}:{ss}
      </Text>
      <Text style={{ color: running ? colors.onAccent : colors.accent, fontSize: 14, fontWeight: "700" }}>
        {running ? "Stop" : "Start"}
      </Text>
    </Pressable>
  );
}
