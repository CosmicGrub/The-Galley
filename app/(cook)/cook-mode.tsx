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

import { usePlus } from "@/components/plus-provider";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Text, View, ScrollView } from "react-native";
import Animated, {
  SlideInLeft, SlideInRight, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withRepeat, withTiming,
  useReducedMotion, cancelAnimation,
} from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";
import { usePantry } from "@/components/pantry-provider";
import { useRecipes } from "@/components/recipes-provider";
import { parseStepTimer } from "@/domain/cookjournal";
import { colors, gradients, shadows } from "@/theme/colors";
import { SPRING } from "@/theme/motion";
import { useBreakpoint } from "@/theme/layout";
import { haptics } from "@/components/haptics";
import { PrimaryButton, SecondaryButton, LinkText, PressableScale, Skeleton, EmptyState } from "@/components/ui";

export default function CookMode() {
  const router = useRouter();
  const { plus } = usePlus();
  const { recipeId } = useLocalSearchParams<{ recipeId?: string }>();
  const id = Array.isArray(recipeId) ? recipeId[0] : recipeId;

  const { recipes, ready } = useRecipes();
  const { made } = usePantry();
  const { gutter, isWide } = useBreakpoint();

  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const [finishing, setFinishing] = useState(false);

  const recipe = useMemo(() => recipes.find((r) => r.id === id), [recipes, id]);

  // A route instance can in principle be reused for a different recipeId
  // (expo-router doesn't remount on param changes) — reset to the first step
  // whenever the id this screen is showing changes.
  useEffect(() => { setIndex(0); setFinishing(false); }, [id]);

  const steps = recipe?.steps ?? [];
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withSpring(steps.length ? (index + 1) / steps.length : 0, SPRING.settle);
  }, [index, steps.length, progress]);
  const bar = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  const close = () => { haptics.select(); router.back(); };

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, padding: 24, gap: 16, justifyContent: "center" }}>
        <Skeleton height={14} width="40%" />
        <Skeleton height={32} />
        <Skeleton height={32} width="80%" />
      </View>
    );
  }

  if (!recipe || steps.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, padding: 20, justifyContent: "center" }}>
        <EmptyState
          emoji="📖"
          title={recipe ? "No steps to walk through" : "Couldn't find that recipe"}
          body={recipe ? "This recipe doesn't have any steps yet." : "It may have been removed. Head back and spin again."}
          action={<PrimaryButton title="Close" onPress={close} />}
        />
      </View>
    );
  }

  const isLast = index === steps.length - 1;
  const step = steps[index];
  const timerSeconds = parseStepTimer(step);

  const goNext = () => { haptics.select(); setDir(1); setIndex((i) => Math.min(steps.length - 1, i + 1)); };
  const goBack = () => { haptics.select(); setDir(-1); setIndex((i) => Math.max(0, i - 1)); };

  // Mirrors the instant "✓ I made this" button on Cook's recipe card exactly
  // (same made() call, same success haptic) — Cook Mode's last step is a
  // second entry point onto the same pantry-deduction path, per the spec's
  // "Data flow" section. logCook() is deliberately NOT called here; /post-cook
  // owns the optional photo/rating flow and the journal write.
  const finish = () => {
    if (finishing) return;
    setFinishing(true);
    haptics.success();
    made(recipe);
    // The photo/rating journal is part of Galley Plus; without it, just close.
    if (plus.unlocked) router.push({ pathname: "/post-cook", params: { recipeId: recipe.id } });
    else router.back();
  };

  const entering = (dir === 1 ? SlideInRight : SlideInLeft)
    .springify().damping(18).stiffness(180).reduceMotion(ReduceMotion.System);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ flexGrow: 1, padding: gutter, paddingBottom: 36, gap: 24, alignItems: "center" }}
    >
      <View style={{ width: "100%", maxWidth: 760, flex: 1, gap: 24 }}>
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <LinkText title="✕ Close" muted onPress={close} />
            <Text style={{ color: colors.secondaryLabel, fontSize: 13, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
              STEP {index + 1} OF {steps.length}
            </Text>
          </View>
          <View
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: steps.length, now: index + 1 }}
            style={{ height: 6, borderRadius: 3, backgroundColor: colors.accentWash, overflow: "hidden" }}
          >
            <Animated.View style={[{ height: 6, borderRadius: 3, backgroundColor: colors.accent, experimental_backgroundImage: gradients.sunrise }, bar]} />
          </View>
        </View>

        <View style={{ flex: 1, justifyContent: "center", gap: 22 }}>
          <Text selectable style={{ color: colors.accent, fontSize: 14, fontWeight: "800", textAlign: "center", textTransform: "uppercase", letterSpacing: 0.8 }}>
            {recipe.title}
          </Text>
          <Animated.View key={index} entering={entering} style={{ gap: 22 }}>
            <Text selectable style={{ color: colors.label, fontSize: isWide ? 32 : 26, lineHeight: isWide ? 44 : 36, fontWeight: "700", textAlign: "center" }}>
              {step}
            </Text>
            {timerSeconds != null && (
              <View style={{ alignItems: "center" }}>
                {/* Keyed on the step index so its own start/stop state resets
                    whenever the visible step changes. */}
                <StepTimer key={index} seconds={timerSeconds} />
              </View>
            )}
          </Animated.View>
        </View>

        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <SecondaryButton title="Back" onPress={goBack} disabled={index === 0} />
          </View>
          <View style={{ flex: 1 }}>
            {isLast ? (
              <PrimaryButton title="✓ Done" tone="herb" onPress={finish} disabled={finishing} />
            ) : (
              <PrimaryButton title="Next" onPress={goNext} />
            )}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

// Per-step countdown. Tracks an absolute end time instead of decrementing once
// a second: JS timers pause when the phone locks or the app goes to the
// background, so the old setInterval countdown fell behind real time exactly
// when people walk away from the stove.
function StepTimer({ seconds }: { seconds: number }) {
  const [remaining, setRemaining] = useState(seconds);
  const [running, setRunning] = useState(false);
  const endAt = useRef<number | null>(null);
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil(((endAt.current ?? Date.now()) - Date.now()) / 1000));
      setRemaining(left);
    };
    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [running]);

  // Auto-stop (and a completion buzz) once the countdown hits zero.
  useEffect(() => {
    if (running && remaining === 0) {
      setRunning(false);
      endAt.current = null;
      haptics.success();
    }
  }, [running, remaining]);

  useEffect(() => {
    if (running && !reduced) {
      pulse.value = withRepeat(withTiming(1.04, { duration: 700 }), -1, true);
    } else {
      cancelAnimation(pulse);
      pulse.value = withSpring(1, SPRING.settle);
    }
  }, [running, reduced, pulse]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  const toggle = () => {
    haptics.tap();
    if (running) {
      endAt.current = null;
      setRunning(false);
      return;
    }
    const start = remaining === 0 ? seconds : remaining; // restart after finishing
    setRemaining(start);
    endAt.current = Date.now() + start * 1000;
    setRunning(true);
  };

  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  return (
    <Animated.View style={ring}>
      <PressableScale
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={`Step timer, ${mm} minutes ${ss} seconds remaining. ${running ? "Pause" : "Start"}.`}
        style={{
          flexDirection: "row", alignItems: "center", gap: 12, alignSelf: "center",
          paddingHorizontal: 22, paddingVertical: 14, borderRadius: 999,
          borderWidth: 1, borderColor: running ? colors.accent : colors.separator,
          backgroundColor: running ? colors.accent : colors.card,
          experimental_backgroundImage: running ? gradients.ember : undefined,
          boxShadow: running ? shadows.glow : shadows.soft,
        }}
      >
        <Text style={{ color: running ? colors.onAccent : colors.label, fontSize: 24, fontWeight: "800", fontVariant: ["tabular-nums"] }}>
          ⏱ {mm}:{ss}
        </Text>
        <Text style={{ color: running ? colors.onAccent : colors.accent, fontSize: 15, fontWeight: "800" }}>
          {running ? "Pause" : remaining === 0 ? "Restart" : "Start"}
        </Text>
      </PressableScale>
    </Animated.View>
  );
}
