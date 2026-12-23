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
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Text, View, ScrollView } from "react-native";
import Animated, {
  SlideInLeft, SlideInRight, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withRepeat, withTiming,
  useReducedMotion, cancelAnimation,
} from "react-native-reanimated";
import { useLocalSearchParams, useRouter } from "expo-router";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { usePantry } from "@/components/pantry-provider";
import { useRecipes } from "@/components/recipes-provider";
import { parseStepTimer } from "@/domain/cookjournal";
import { scaleRecipe } from "@/domain/convert";
import { leave } from "@/components/leave";
import { prepareTimerAlert, timerAlert } from "@/components/timer-alert";
import { colors, gradients, shadows } from "@/theme/colors";
import { SPRING } from "@/theme/motion";
import { useBreakpoint } from "@/theme/layout";
import { haptics } from "@/components/haptics";
import { Chip, PrimaryButton, SecondaryButton, LinkText, PressableScale, Skeleton, EmptyState } from "@/components/ui";

export default function CookMode() {
  const router = useRouter();
  const { plus } = usePlus();
  const { recipeId, servings } = useLocalSearchParams<{ recipeId?: string; servings?: string }>();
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
  const timers = useStepTimers();
  const resetTimers = timers.reset;
  useEffect(() => { setIndex(0); setFinishing(false); resetTimers(); }, [id, resetTimers]);

  // Flour on your hands and a dark phone don't mix.
  useEffect(() => {
    activateKeepAwakeAsync("cook-mode").catch(() => {});
    return () => { deactivateKeepAwake("cook-mode").catch(() => {}); };
  }, []);

  const steps = recipe?.steps ?? [];
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withSpring(steps.length ? (index + 1) / steps.length : 0, SPRING.settle);
  }, [index, steps.length, progress]);
  const bar = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  const close = () => { haptics.select(); leave(router); };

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
    const cooked = Number(servings);
    made(cooked > 0 ? scaleRecipe(recipe, cooked / recipe.servings) : recipe);
    // The photo/rating journal is part of Galley Plus; without it, just close.
    // Replace, so Back from the photo step doesn't land on a finished Cook Mode.
    if (plus.unlocked) router.replace({ pathname: "/post-cook", params: { recipeId: recipe.id } });
    else leave(router);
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

        {/* Timers left on other steps keep going: show them, and jump back on tap. */}
        {timers.active.filter((i) => i !== index).map((i) => (
          <View key={i} style={{ alignItems: "center" }}>
            <Chip tone="accent" label={`⏱ Step ${i + 1} · ${timers.finished(i) ? "time's up" : clock(timers.remaining(i, 0))}`}
              accessibilityLabel={`Timer for step ${i + 1}. Go to that step.`}
              onPress={() => { haptics.select(); setDir(i < index ? -1 : 1); setIndex(i); }} />
          </View>
        ))}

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
                <StepTimer remaining={timers.remaining(index, timerSeconds)} running={timers.running(index)}
                  onToggle={() => timers.toggle(index, timerSeconds)} />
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

const clock = (seconds: number) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

interface Timer { left: number; endAt: number | null } // left is only read while paused

// One countdown per step, kept here rather than in the step so moving to the next
// step doesn't lose it. Tracks absolute end times instead of decrementing once a
// second: JS timers pause when the phone locks or the app goes to the background,
// so a plain countdown fell behind exactly when people walk away from the stove.
function useStepTimers() {
  const [timers, setTimers] = useState<Record<number, Timer>>({});
  const [now, setNow] = useState(() => Date.now());
  const anyRunning = Object.values(timers).some((t) => t.endAt != null);

  useEffect(() => {
    if (!anyRunning) return;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      const done = Object.keys(timers).map(Number).filter((i) => timers[i].endAt != null && timers[i].endAt! <= at);
      if (!done.length) return;
      setTimers((cur) => ({ ...cur, ...Object.fromEntries(done.map((i) => [i, { left: 0, endAt: null }])) }));
      timerAlert();
    };
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }, [anyRunning, timers]);

  const remaining = (i: number, seconds: number) => {
    const t = timers[i];
    if (!t) return seconds;
    return t.endAt == null ? t.left : Math.max(0, Math.ceil((t.endAt - now) / 1000));
  };
  const running = (i: number) => timers[i]?.endAt != null;
  const toggle = (i: number, seconds: number) => {
    haptics.tap();
    prepareTimerAlert();
    const at = Date.now();
    const left = remaining(i, seconds);
    setNow(at);
    setTimers((cur) => ({
      ...cur,
      [i]: running(i) ? { left, endAt: null } : { left, endAt: at + (left || seconds) * 1000 }, // 0 left: restart
    }));
  };
  const finished = (i: number) => timers[i] != null && timers[i].endAt == null && timers[i].left === 0;
  const active = Object.keys(timers).map(Number).filter((i) => running(i) || finished(i));
  const reset = useCallback(() => setTimers({}), []);
  return { remaining, running, finished, toggle, active, reset };
}

function StepTimer({ remaining, running, onToggle }: { remaining: number; running: boolean; onToggle: () => void }) {
  const reduced = useReducedMotion();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (running && !reduced) {
      pulse.value = withRepeat(withTiming(1.04, { duration: 700 }), -1, true);
    } else {
      cancelAnimation(pulse);
      pulse.value = withSpring(1, SPRING.settle);
    }
  }, [running, reduced, pulse]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  return (
    <Animated.View style={ring}>
      <PressableScale
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`Step timer, ${Math.floor(remaining / 60)} minutes ${remaining % 60} seconds remaining. ${running ? "Pause" : "Start"}.`}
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
          ⏱ {clock(remaining)}
        </Text>
        <Text style={{ color: running ? colors.onAccent : colors.accent, fontSize: 15, fontWeight: "800" }}>
          {running ? "Pause" : remaining === 0 ? "Restart" : "Start"}
        </Text>
      </PressableScale>
    </Animated.View>
  );
}
