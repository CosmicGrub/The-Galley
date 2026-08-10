import React, { useMemo, useState } from "react";
import { Text, ScrollView, View, Pressable, ActivityIndicator, Modal } from "react-native";
import Animated, { FadeInDown, FadeIn, LinearTransition } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { usePantry } from "@/components/pantry-provider";
import { useRecipes } from "@/components/recipes-provider";
import { useShopping } from "@/components/shopping-provider";
import { useShield } from "@/components/shield-provider";
import { matchRecipes, pickOne, makeableNow, almostMakeable } from "@/domain/matcher";
import { scaleRecipe } from "@/domain/convert";
import { CookingMethod, Recipe, RecipeFilter } from "@/domain/types";
import { ShieldStatus } from "@/domain/shield";
import { colors } from "@/theme/colors";
import { Card, PrimaryButton, Chip } from "@/components/ui";
import { Link, useRouter } from "expo-router";

const DIETS = ["vegetarian", "vegan"] as const;
const TIMES: { label: string; v?: number }[] = [
  { label: "Any time" }, { label: "≤15 min", v: 15 }, { label: "≤30 min", v: 30 },
];
const METHODS: { label: string; v: CookingMethod }[] = [
  { label: "Stove", v: "stove" }, { label: "Oven", v: "oven" },
  { label: "Air fryer", v: "air-fryer" }, { label: "Microwave", v: "microwave" },
  { label: "Toaster oven", v: "toaster-oven" }, { label: "No-cook", v: "no-cook" },
];

function haptic() { if (process.env.EXPO_OS === "ios") void Haptics.selectionAsync(); }

export default function Cook() {
  const router = useRouter();
  const { pantry, ready, made, undoMade, canUndo } = usePantry();
  const { recipes } = useRecipes();
  const shopping = useShopping();
  const { verdict } = useShield();

  const [spin, setSpin] = useState(0);
  const [diets, setDiets] = useState<string[]>([]);
  const [maxMinutes, setMaxMinutes] = useState<number | undefined>(undefined);
  const [methods, setMethods] = useState<CookingMethod[]>([]);
  const [showAlmost, setShowAlmost] = useState(false);
  const [servings, setServings] = useState<number | null>(null);

  const filters: RecipeFilter = useMemo(
    () => ({ diets, maxMinutes, methods }), [diets, maxMinutes, methods]
  );
  const ranked = useMemo(
    () => matchRecipes(pantry, recipes, { assumeStaples: true, filters }),
    [pantry, recipes, filters]
  );
  // Shield composes on top of the matcher's output (matcher.ts itself stays
  // untouched, per the design spec's non-goals): drop "avoid" verdicts here,
  // before pickOne/makeableNow/almostMakeable ever see them. "caution"
  // results stay in the ranked list — they're just badged in the UI below.
  const shielded = useMemo(
    () => ranked.filter((m) => verdict(m.recipe).status !== "avoid"),
    [ranked, verdict]
  );
  const makeable = useMemo(() => makeableNow(shielded), [shielded]);
  const almost = useMemo(() => almostMakeable(shielded, 1), [shielded]);
  const pick = pickOne(makeable.length ? makeable : shielded, spin);

  const toggle = <T,>(arr: T[], v: T, set: (x: T[]) => void) => {
    haptic();
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  };

  if (!ready)
    return (
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20 }}>
        <ActivityIndicator color={colors.accent} />
      </ScrollView>
    );

  const r = pick?.recipe;
  const factor = r && servings ? servings / r.servings : 1;
  const shown = r && factor !== 1 ? scaleRecipe(r, factor) : r;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: 56 }}>
      {/* Filters */}
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {DIETS.map((d) => (
            <Pressable key={d} onPress={() => toggle(diets, d, setDiets)}>
              <Chip label={d} tone={diets.includes(d) ? "accent" : "default"} />
            </Pressable>
          ))}
          {TIMES.map((t) => (
            <Pressable key={t.label} onPress={() => { haptic(); setMaxMinutes(t.v); }}>
              <Chip label={t.label} tone={maxMinutes === t.v ? "accent" : "default"} />
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {METHODS.map((m) => (
            <Pressable key={m.v} onPress={() => toggle(methods, m.v, setMethods)}>
              <Chip label={m.label} tone={methods.includes(m.v) ? "accent" : "default"} />
            </Pressable>
          ))}
        </View>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 18 }}>
        <Link href="/new-recipe" asChild>
          <Pressable>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>＋ Add your own recipe</Text>
          </Pressable>
        </Link>
        {/* History entry point — this screen has no header-button precedent
            (tab-stack.tsx's shared screenOptions don't set one anywhere in
            this codebase), so this mirrors Round 1's in-body Link pattern
            from app/(pantry)/index.tsx (Shield/Label-check) instead. */}
        <Link href="/history" asChild>
          <Pressable>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>History →</Text>
          </Pressable>
        </Link>
      </View>

      {pantry.length === 0 ? (
        <Text selectable style={{ color: colors.secondaryLabel, fontSize: 17, lineHeight: 25 }}>
          Add a few things in Pantry and I'll hand you one thing to make — not twenty.
        </Text>
      ) : !pick ? (
        <Text style={{ color: colors.secondaryLabel, fontSize: 17 }}>
          Nothing matches those filters yet. Loosen a filter or add a couple staples in Pantry.
        </Text>
      ) : (
        <>
          <Text style={eyebrow}>{makeable.length ? "You can make this right now" : "Closest match"}</Text>
          <Animated.View key={spin} entering={FadeInDown.duration(260)}>
            <Card>
              <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                <Text selectable style={{ fontSize: 24, fontWeight: "800", color: colors.label, flex: 1 }}>{shown!.title}</Text>
                <ShieldBadge recipe={r!} />
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                <Chip label={`${shown!.minutes} min`} />
                <Chip label={`serves ${shown!.servings}`} />
                {(r!.method ?? ["stove"]).map((m) => <Chip key={m} label={m} />)}
                {pick!.usesPerishable > 0 && <Chip label="uses what's expiring" tone="warn" />}
              </View>

              {/* Scale-to-fit */}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14 }}>
                <Text style={{ color: colors.secondaryLabel, fontWeight: "600" }}>Scale to</Text>
                <Stepper value={servings ?? r!.servings} min={1} max={12}
                  onChange={(v) => { haptic(); setServings(v); }} />
                <Text style={{ color: colors.secondaryLabel }}>servings</Text>
              </View>

              <Text style={section}>Ingredients</Text>
              {shown!.ingredients.map((i, idx) => (
                <Text key={idx} selectable style={li}>
                  {"\u2022 "}{i.qty ? `${i.qty}${i.unit && i.unit !== "count" ? i.unit : ""} ` : ""}{i.name}
                  {i.staple ? "  (staple)" : ""}{i.optional ? "  (optional)" : ""}
                </Text>
              ))}

              <Text style={section}>Steps</Text>
              {shown!.steps.map((st, idx) => (
                <Text key={idx} selectable style={li}>{idx + 1}. {st}</Text>
              ))}
            </Card>
          </Animated.View>

          {pick!.makeable && (
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <PrimaryButton title="✓ I made this" onPress={() => {
                  if (process.env.EXPO_OS === "ios") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  made(r!);            // deduct ingredients from the pantry
                  setServings(null);
                  setSpin((x) => x + 1);
                  // Instant logging is no longer the terminal action — it now
                  // also opens the optional photo/rating flow, skippable in
                  // one tap there. Pantry deduction above is unchanged.
                  router.push({ pathname: "/post-cook", params: { recipeId: r!.id } });
                }} />
              </View>
              <Link href={{ pathname: "/cook-mode", params: { recipeId: r!.id } }} asChild>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Start Cooking"
                  style={{
                    flex: 1, paddingVertical: 15, borderRadius: 14, borderCurve: "continuous",
                    borderWidth: 1, borderColor: colors.separator, alignItems: "center",
                  }}
                >
                  <Text style={{ color: colors.label, fontWeight: "700", fontSize: 16 }}>▶ Start Cooking</Text>
                </Pressable>
              </Link>
            </View>
          )}
          <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 18 }}>
            <Pressable onPress={() => { haptic(); setSpin((x) => x + 1); }} style={{ paddingVertical: 12 }}>
              <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 16 }}>Spin again</Text>
            </Pressable>
            {canUndo && (
              <Pressable onPress={() => { haptic(); undoMade(); }} style={{ paddingVertical: 12 }}>
                <Text style={{ color: colors.secondaryLabel, fontWeight: "700", fontSize: 16 }}>↩ Undo</Text>
              </Pressable>
            )}
          </View>

          <Animated.Text entering={FadeIn} style={{ color: colors.secondaryLabel, textAlign: "center", fontVariant: ["tabular-nums"] }}>
            {makeable.length} you can make now · {almost.length} a shop away
          </Animated.Text>
        </>
      )}

      {/* Opt-in: almost makeable -> shopping */}
      {almost.length > 0 && (
        <View style={{ gap: 10, marginTop: 6 }}>
          <Pressable onPress={() => { haptic(); setShowAlmost((s) => !s); }}>
            <Text style={{ color: colors.accent, fontWeight: "700" }}>
              {showAlmost ? "Hide" : `Show ${almost.length} you're one item away from →`}
            </Text>
          </Pressable>
          {showAlmost && almost.map((a) => (
            <Animated.View key={a.recipe.id} layout={LinearTransition} entering={FadeIn}>
              <Card>
                <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                  <Text selectable style={{ fontSize: 18, fontWeight: "800", color: colors.label, flex: 1 }}>{a.recipe.title}</Text>
                  <ShieldBadge recipe={a.recipe} />
                </View>
                <Text selectable style={{ color: colors.accent, marginTop: 4, fontWeight: "600" }}>
                  Just need: {a.missing.join(", ")}
                </Text>
                <View style={{ marginTop: 10 }}>
                  <Chip label={`+ Add ${a.missing.length > 1 ? "items" : a.missing[0]} to list`}
                    tone="accent" onPress={() => { haptic(); shopping.add(a.missing); }} />
                </View>
              </Card>
            </Animated.View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

function Stepper({ value, min, max, onChange }:
  { value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14,
      borderWidth: 1, borderColor: colors.separator, borderRadius: 20, borderCurve: "continuous",
      paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.card }}>
      <Pressable onPress={() => onChange(Math.max(min, value - 1))} hitSlop={8}>
        <Text style={{ fontSize: 20, color: colors.accent, fontWeight: "800" }}>−</Text>
      </Pressable>
      <Text style={{ fontSize: 16, fontWeight: "700", color: colors.label, fontVariant: ["tabular-nums"], minWidth: 18, textAlign: "center" }}>{value}</Text>
      <Pressable onPress={() => onChange(Math.min(max, value + 1))} hitSlop={8}>
        <Text style={{ fontSize: 20, color: colors.accent, fontWeight: "800" }}>+</Text>
      </Pressable>
    </View>
  );
}

// Shield status badge: three fixed visual states (safe/caution/avoid), tappable
// to open a "why" sheet listing verdict.reasons. Self-contained (owns its own
// sheet-open state) so it drops into any recipe card/detail with just a
// `recipe` prop — no state to lift into the screen for each usage site.
function ShieldBadge({ recipe }: { recipe: Recipe }) {
  const { verdict } = useShield();
  const [open, setOpen] = useState(false);
  const v = verdict(recipe);
  const meta = SHIELD_META[v.status];
  const reasons = v.reasons.length ? v.reasons : ["No conflicts found with your shield"];

  return (
    <>
      <Pressable
        onPress={() => { haptic(); setOpen(true); }}
        accessibilityRole="button"
        accessibilityLabel={`Shield status: ${meta.label}. Tap for details.`}
        style={{ flexDirection: "row", alignItems: "center", gap: 4,
          paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderCurve: "continuous",
          backgroundColor: meta.bg }}
      >
        <Text style={{ fontSize: 12, fontWeight: "800", color: meta.fg }}>{meta.icon}</Text>
        <Text style={{ fontSize: 12, fontWeight: "700", color: meta.fg }}>{meta.label}</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}
          onPress={() => setOpen(false)}
        >
          {/* Swallow taps on the sheet itself so they don't fall through to the backdrop dismiss above. */}
          <Pressable onPress={() => {}}>
            <View style={{ backgroundColor: colors.card, borderTopLeftRadius: 20, borderTopRightRadius: 20,
              borderCurve: "continuous", padding: 20, paddingBottom: 36, gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderCurve: "continuous", backgroundColor: meta.bg }}>
                  <Text style={{ fontSize: 12, fontWeight: "700", color: meta.fg }}>{meta.icon} {meta.label}</Text>
                </View>
              </View>
              <Text selectable style={{ fontSize: 18, fontWeight: "800", color: colors.label }}>{recipe.title}</Text>
              <View style={{ gap: 6, marginTop: 4 }}>
                {reasons.map((line, idx) => (
                  <Text key={idx} selectable style={{ color: colors.secondaryLabel, fontSize: 15, lineHeight: 21 }}>
                    {"• "}{line}
                  </Text>
                ))}
              </View>
              <Pressable onPress={() => setOpen(false)} style={{ marginTop: 10, alignSelf: "center", paddingVertical: 10, paddingHorizontal: 20 }}>
                <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 16 }}>Close</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const eyebrow = { color: colors.secondaryLabel, fontSize: 13, fontWeight: "700" as const, textTransform: "uppercase" as const, letterSpacing: 0.6 };
const section = { marginTop: 16, marginBottom: 6, fontSize: 13, fontWeight: "700" as const, color: colors.secondaryLabel, textTransform: "uppercase" as const, letterSpacing: 0.5 };
const li = { color: colors.label, fontSize: 16, lineHeight: 24, marginBottom: 2 };

// Shield badge palette — three fixed visual states off the shared semantic
// colors (colors.danger backs both this badge and the Label Checker's "avoid"
// status, see src/theme/colors.ts).
const SHIELD_META: Record<ShieldStatus, { label: string; icon: string; bg: string; fg: string }> = {
  safe: { label: "Safe", icon: "✓", bg: colors.good, fg: colors.onAccent },
  caution: { label: "Caution", icon: "!", bg: colors.warn, fg: colors.onAccent },
  avoid: { label: "Avoid", icon: "✕", bg: colors.danger, fg: colors.onAccent },
};
