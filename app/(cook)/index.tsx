import React, { useEffect, useMemo, useState } from "react";
import { Text, View, Pressable, Modal } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { usePantry } from "@/components/pantry-provider";
import { useRecipes } from "@/components/recipes-provider";
import { useShopping } from "@/components/shopping-provider";
import { useShield } from "@/components/shield-provider";
import { usePlus } from "@/components/plus-provider";
import { matchRecipes, pickOne, makeableNow, almostMakeable } from "@/domain/matcher";
import { scaleRecipe } from "@/domain/convert";
import { CookingMethod, Recipe, RecipeFilter } from "@/domain/types";
import { ShieldStatus } from "@/domain/shield";
import { colors } from "@/theme/colors";
import { SPRING, enterHero, enterItem, fadeIn, fadeOut, layout } from "@/theme/motion";
import { useBreakpoint } from "@/theme/layout";
import { haptics } from "@/components/haptics";
import {
  Card, PrimaryButton, SecondaryButton, Chip, Screen, Columns, Grid, SectionLabel, LinkText,
  Segmented, Stepper, Skeleton, SkeletonCard, EmptyState, HeroCard, PressableScale,
} from "@/components/ui";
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

export default function Cook() {
  const router = useRouter();
  const { pantry, ready, made, undoMade, canUndo } = usePantry();
  const { recipes } = useRecipes();
  const shopping = useShopping();
  const { verdict } = useShield();
  const { plus } = usePlus();
  const { isWide } = useBreakpoint();

  const [spin, setSpin] = useState(0);
  const [diets, setDiets] = useState<string[]>([]);
  const [maxMinutes, setMaxMinutes] = useState<number | undefined>(undefined);
  const [methods, setMethods] = useState<CookingMethod[]>([]);
  const [showAlmost, setShowAlmost] = useState(false);
  const [servings, setServings] = useState<number | null>(null);
  // Two-pane (tablets, unfolded foldables, landscape): the recipe chosen from the
  // master list. Phones keep the single "one thing to cook" pick.
  const [chosenId, setChosenId] = useState<string | null>(null);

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
  const chosen = isWide && chosenId ? makeable.find((m) => m.recipe.id === chosenId) : undefined;
  const pick = chosen ?? pickOne(makeable.length ? makeable : shielded, spin);
  const activeFilters = diets.length + methods.length + (maxMinutes ? 1 : 0);

  const toggle = <T,>(arr: T[], v: T, set: (x: T[]) => void) =>
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const respin = () => { haptics.thud(); setServings(null); setChosenId(null); setSpin((x) => x + 1); };
  const choose = (id: string) => { haptics.select(); setServings(null); setChosenId(id); };

  if (!ready)
    return (
      <Screen>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {[80, 64, 96, 72].map((w, i) => <Skeleton key={i} height={34} width={w} radius={999} />)}
        </View>
        <SkeletonCard lines={6} />
      </Screen>
    );

  const r = pick?.recipe;
  const factor = r && servings ? servings / r.servings : 1;
  const shown = r && factor !== 1 ? scaleRecipe(r, factor) : r;

  const filterPanel = (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <SectionLabel>Filters{activeFilters ? ` · ${activeFilters}` : ""}</SectionLabel>
        {activeFilters > 0 && (
          <LinkText title="Reset" muted onPress={() => { setDiets([]); setMethods([]); setMaxMinutes(undefined); }} />
        )}
      </View>
      <Segmented
        accessibilityLabel="Time limit"
        options={TIMES.map((t) => ({ label: t.label, value: t.v ?? 0 }))}
        value={maxMinutes ?? 0}
        onChange={(v) => setMaxMinutes(v || undefined)}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {DIETS.map((d) => (
          <Chip key={d} label={d} selected={diets.includes(d)} onPress={() => toggle(diets, d, setDiets)} />
        ))}
        {METHODS.map((m) => (
          <Chip key={m.v} label={m.label} selected={methods.includes(m.v)} onPress={() => toggle(methods, m.v, setMethods)} />
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 18 }}>
        <Link href="/new-recipe" asChild>
          <LinkText title="＋ Add your own recipe" />
        </Link>
        <Link href="/history" asChild>
          <LinkText title={plus.unlocked ? "History →" : "History · Plus →"} />
        </Link>
      </View>
    </View>
  );

  const result = pantry.length === 0 ? (
    <EmptyState
      emoji="🧺"
      title="Your pantry is empty"
      body="Add a few things in Pantry and I'll hand you one thing to make — not twenty."
      action={<PrimaryButton title="Go to Pantry" onPress={() => router.navigate("/(pantry)")} />}
    />
  ) : !pick ? (
    <EmptyState
      emoji="🔍"
      title="Nothing matches yet"
      body="Loosen a filter or add a couple of staples in Pantry."
      action={activeFilters ? <SecondaryButton title="Reset filters" onPress={() => { setDiets([]); setMethods([]); setMaxMinutes(undefined); }} /> : undefined}
    />
  ) : (
    <View style={{ gap: 14 }}>
      <Animated.View key={`${spin}-${r!.id}`} entering={enterHero()} exiting={fadeOut}>
        <HeroCard
          tone={makeable.length ? "ember" : "sunrise"}
          header={
            <>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                <Text style={heroEyebrow}>{makeable.length ? "You can make this right now" : "Closest match"}</Text>
                <ShieldBadge recipe={r!} />
              </View>
              <Text selectable style={{ fontSize: isWide ? 32 : 28, lineHeight: isWide ? 38 : 33, fontWeight: "900", color: colors.onAccent, letterSpacing: -0.4 }}>
                {shown!.title}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <HeroPill label={`⏱ ${shown!.minutes} min`} />
                <HeroPill label={`🍽 serves ${shown!.servings}`} />
                {(r!.method ?? ["stove"]).map((m) => <HeroPill key={m} label={m} />)}
                {pick!.usesPerishable > 0 && <HeroPill label="⚡ uses what's expiring" strong />}
              </View>
            </>
          }
        >
          {/* Scale-to-fit */}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <Text style={{ color: colors.secondaryLabel, fontWeight: "700" }}>Scale to</Text>
            <Stepper value={servings ?? r!.servings} min={1} max={12} onChange={setServings} />
            <Text style={{ color: colors.secondaryLabel }}>servings</Text>
          </View>

          <View style={{ flexDirection: isWide ? "row" : "column", gap: isWide ? 24 : 0 }}>
            <View style={{ flex: isWide ? 0.42 : undefined }}>
              <Text style={section}>Ingredients</Text>
              {shown!.ingredients.map((i, idx) => (
                <Animated.View key={idx} entering={enterItem(idx)} style={{ flexDirection: "row", gap: 10, alignItems: "flex-start", paddingVertical: 3 }}>
                  <View style={{ width: 7, height: 7, borderRadius: 4, marginTop: 9, backgroundColor: i.staple || i.optional ? colors.separator : colors.accent }} />
                  <Text selectable style={[li, { flex: 1 }]}>
                    {i.qty ? <Text style={{ fontWeight: "800", fontVariant: ["tabular-nums"] }}>{`${i.qty}${i.unit && i.unit !== "count" ? i.unit : ""} `}</Text> : null}
                    {i.name}
                    {i.staple ? <Text style={{ color: colors.secondaryLabel }}>  · staple</Text> : null}
                    {i.optional ? <Text style={{ color: colors.secondaryLabel }}>  · optional</Text> : null}
                  </Text>
                </Animated.View>
              ))}
            </View>
            <View style={{ flex: isWide ? 0.58 : undefined }}>
              <Text style={section}>Steps</Text>
              {shown!.steps.map((st, idx) => (
                <Animated.View key={idx} entering={enterItem(idx + 2)} style={{ flexDirection: "row", gap: 12, paddingVertical: 5 }}>
                  <View style={{ width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.accentWash }}>
                    <Text style={{ color: colors.accent, fontWeight: "900", fontSize: 13, fontVariant: ["tabular-nums"] }}>{idx + 1}</Text>
                  </View>
                  <Text selectable style={[li, { flex: 1 }]}>{st}</Text>
                </Animated.View>
              ))}
            </View>
          </View>
        </HeroCard>
      </Animated.View>

      {pick!.makeable && (
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <PrimaryButton title="✓ I made this" onPress={() => {
              haptics.success();
              made(r!);            // deduct ingredients from the pantry
              setServings(null);
              setChosenId(null);
              setSpin((x) => x + 1);
              // Instant logging is no longer the terminal action — it now
              // also opens the optional photo/rating flow, skippable in
              // one tap there. Pantry deduction above is unchanged.
              // Photo/rating journal is Galley Plus; the pantry deduction above is free.
              if (plus.unlocked) router.push({ pathname: "/post-cook", params: { recipeId: r!.id } });
            }} />
          </View>
          <View style={{ flex: 1 }}>
            <SecondaryButton title="▶ Start Cooking"
              onPress={() => router.push({ pathname: "/cook-mode", params: { recipeId: r!.id } })} />
          </View>
        </View>
      )}
      <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 22 }}>
        <SpinButton spin={spin} onPress={respin} />
        {canUndo && <LinkText title="↩ Undo" muted onPress={() => { haptics.tap(); undoMade(); }} />}
      </View>

      <Animated.Text entering={fadeIn} style={{ color: colors.secondaryLabel, textAlign: "center", fontVariant: ["tabular-nums"] }}>
        <Text style={{ color: colors.good, fontWeight: "800" }}>{makeable.length}</Text> you can make now ·{" "}
        <Text style={{ color: colors.accent, fontWeight: "800" }}>{almost.length}</Text> a shop away
      </Animated.Text>
    </View>
  );

  const almostPanel = almost.length > 0 && (
    <View style={{ gap: 10, marginTop: 6 }}>
      <LinkText
        title={showAlmost ? "Hide one-item-away ideas" : `Show ${almost.length} you're one item away from →`}
        onPress={() => setShowAlmost((s) => !s)}
      />
      {showAlmost && (
        <Grid max={2}>
          {almost.map((a, i) => (
            <Animated.View key={a.recipe.id} layout={layout} entering={enterItem(i)}>
              <Card style={{ gap: 6 }}>
                <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                  <Text selectable style={{ fontSize: 18, fontWeight: "800", color: colors.label, flex: 1 }}>{a.recipe.title}</Text>
                  <ShieldBadge recipe={a.recipe} />
                </View>
                <Text selectable style={{ color: colors.accent, fontWeight: "700" }}>
                  Just need: {a.missing.join(", ")}
                </Text>
                <View style={{ flexDirection: "row", marginTop: 4 }}>
                  <Chip label={`+ Add ${a.missing.length > 1 ? "items" : a.missing[0]} to list`}
                    tone="soft" onPress={() => { haptics.success(); shopping.add(a.missing); }} />
                </View>
              </Card>
            </Animated.View>
          ))}
        </Grid>
      )}
    </View>
  );

  // Master list for the two-pane layout: everything makeable right now, best first.
  const masterPanel = isWide && makeable.length > 1 && (
    <View style={{ gap: 8 }}>
      <SectionLabel>You can make · {makeable.length}</SectionLabel>
      {makeable.slice(0, 24).map((m, i) => {
        const active = m.recipe.id === r?.id;
        return (
          <Animated.View key={m.recipe.id} entering={enterItem(i)} layout={layout}>
            <PressableScale
              onPress={() => choose(m.recipe.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${m.recipe.title}, ${m.recipe.minutes} minutes${m.usesPerishable ? ", uses what's expiring" : ""}`}
              style={{
                flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, borderCurve: "continuous",
                backgroundColor: active ? colors.accentWash : colors.card,
                borderWidth: 1, borderColor: active ? colors.accent : colors.separator,
              }}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text numberOfLines={2} style={{ fontSize: 15, fontWeight: "800", color: active ? colors.accent : colors.label }}>{m.recipe.title}</Text>
                <Text style={{ fontSize: 13, color: colors.secondaryLabel, fontVariant: ["tabular-nums"] }}>
                  {m.recipe.minutes} min{m.usesPerishable ? " · ⚡ uses expiring" : ""}
                </Text>
              </View>
              <ShieldBadge recipe={m.recipe} />
            </PressableScale>
          </Animated.View>
        );
      })}
    </View>
  );

  return (
    <Screen>
      <Columns leftWidth={0.34} left={<>{filterPanel}{masterPanel}</>} right={<>{result}{almostPanel}</>} />
    </Screen>
  );
}

function HeroPill({ label, strong }: { label: string; strong?: boolean }) {
  return (
    <View style={{
      paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999,
      backgroundColor: strong ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.18)",
      borderWidth: 1, borderColor: "rgba(255,255,255,0.28)",
    }}>
      <Text style={{ color: strong ? colors.accent : colors.onAccent, fontWeight: "700", fontSize: 13 }}>{label}</Text>
    </View>
  );
}

/** "Spin again" with a die that spring-rotates a full turn on every spin. */
function SpinButton({ spin, onPress }: { spin: number; onPress: () => void }) {
  const rot = useSharedValue(0);
  useEffect(() => { rot.value = withSpring(spin * 360, SPRING.hero); }, [spin, rot]);
  const s = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }] }));
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel="Spin again"
      style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, paddingHorizontal: 16,
        borderRadius: 999, backgroundColor: colors.accentWash }}>
      <Animated.Text style={[{ fontSize: 18 }, s]}>🎲</Animated.Text>
      <Text style={{ color: colors.accent, fontWeight: "800", fontSize: 16 }}>Spin again</Text>
    </PressableScale>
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
        onPress={() => { haptics.select(); setOpen(true); }}
        accessibilityRole="button"
        accessibilityLabel={`Shield status: ${meta.label}. Tap for details.`}
        style={{ flexDirection: "row", alignItems: "center", gap: 4,
          paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderCurve: "continuous",
          backgroundColor: meta.bg, borderWidth: 1, borderColor: "rgba(255,255,255,0.7)" }}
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

const heroEyebrow = { color: "rgba(255,255,255,0.88)", fontSize: 12, fontWeight: "800" as const, textTransform: "uppercase" as const, letterSpacing: 0.9, flexShrink: 1 };
const section = { marginTop: 18, marginBottom: 8, fontSize: 13, fontWeight: "800" as const, color: colors.secondaryLabel, textTransform: "uppercase" as const, letterSpacing: 0.5 };
const li = { color: colors.label, fontSize: 16, lineHeight: 24, marginBottom: 2 };

// Shield badge palette — three fixed visual states off the shared semantic
// colors (colors.danger backs both this badge and the Label Checker's "avoid"
// status, see src/theme/colors.ts).
const SHIELD_META: Record<ShieldStatus, { label: string; icon: string; bg: string; fg: string }> = {
  safe: { label: "Safe", icon: "✓", bg: colors.good, fg: colors.onAccent },
  caution: { label: "Caution", icon: "!", bg: colors.warn, fg: colors.onAccent },
  avoid: { label: "Avoid", icon: "✕", bg: colors.danger, fg: colors.onAccent },
};
