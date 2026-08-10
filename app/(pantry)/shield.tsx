import React, { useState } from "react";
import { Text, TextInput, ScrollView, View, Pressable } from "react-native";
import Animated, { LinearTransition, FadeIn } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { useShield } from "@/components/shield-provider";
import { ALLERGEN_LABEL } from "@/data/allergens";
import { AllergenId, Severity } from "@/domain/shield";
import { colors } from "@/theme/colors";
import { Card, Chip, PrimaryButton } from "@/components/ui";

const ALLERGEN_IDS = Object.keys(ALLERGEN_LABEL) as AllergenId[];

function haptic() { if (process.env.EXPO_OS === "ios") void Haptics.selectionAsync(); }

export default function Shield() {
  const { profile, toggleAvoid, setSeverity, addCustomRule, removeCustomRule } = useShield();
  const [term, setTerm] = useState("");
  const [action, setAction] = useState<"warn" | "block">("warn");

  const addRule = () => {
    const t = term.trim();
    if (!t) return;
    haptic();
    addCustomRule({ term: t, action });
    setTerm("");
    setAction("warn");
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 48 }}>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        Recipes matching what you avoid get filtered or badged in Cook. "Avoid" excludes a
        recipe outright; "Caution" still shows it, flagged.
      </Text>

      <Text style={sectionStyle}>Allergens</Text>
      <Animated.View layout={LinearTransition} style={{ gap: 8 }}>
        {ALLERGEN_IDS.map((id) => {
          const active = profile.avoid.includes(id);
          const severity: Severity = profile.severities[id] ?? "avoid";
          return (
            <Card key={id} style={{ padding: 14 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: colors.label, fontSize: 16, fontWeight: "600" }}>{ALLERGEN_LABEL[id]}</Text>
                <Pressable onPress={() => { haptic(); toggleAvoid(id); }}>
                  <Chip label={active ? "Avoiding" : "Not avoiding"} tone={active ? "accent" : "default"} />
                </Pressable>
              </View>
              {active && (
                <Animated.View entering={FadeIn} style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                  <Pressable onPress={() => { haptic(); setSeverity(id, "caution"); }}>
                    <Chip label="Caution" tone={severity === "caution" ? "warn" : "default"} />
                  </Pressable>
                  <Pressable onPress={() => { haptic(); setSeverity(id, undefined); }}>
                    <Chip label="Avoid" tone={severity === "avoid" ? "accent" : "default"} />
                  </Pressable>
                </Animated.View>
              )}
            </Card>
          );
        })}
      </Animated.View>

      <Text style={sectionStyle}>Custom rules</Text>
      <Text style={{ color: colors.secondaryLabel, fontSize: 13 }}>
        Match a specific ingredient, brand, or additive not covered above. "Block" behaves like
        avoid; "Warn" behaves like caution.
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput
          style={[inputStyle, { flex: 1 }]}
          placeholder="e.g. red 40"
          placeholderTextColor={colors.secondaryLabel as string}
          value={term}
          onChangeText={setTerm}
          onSubmitEditing={addRule}
          returnKeyType="done"
        />
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Pressable onPress={() => setAction("warn")}>
          <Chip label="Warn" tone={action === "warn" ? "warn" : "default"} />
        </Pressable>
        <Pressable onPress={() => setAction("block")}>
          <Chip label="Block" tone={action === "block" ? "accent" : "default"} />
        </Pressable>
      </View>
      <PrimaryButton title="Add rule" onPress={addRule} disabled={!term.trim()} />

      {profile.customRules.length > 0 && (
        <Animated.View layout={LinearTransition} style={{ marginTop: 6 }}>
          {profile.customRules.map((rule, i) => (
            <Animated.View key={`${rule.term}-${i}`} entering={FadeIn}
              style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center",
                paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.separator }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text selectable style={{ color: colors.label, fontSize: 16 }}>{rule.term}</Text>
                <Chip label={rule.action} tone={rule.action === "block" ? "accent" : "warn"} />
              </View>
              <Pressable onPress={() => { haptic(); removeCustomRule(i); }} hitSlop={8}>
                <Text style={{ color: colors.secondaryLabel, fontSize: 16 }}>✕</Text>
              </Pressable>
            </Animated.View>
          ))}
        </Animated.View>
      )}
    </ScrollView>
  );
}

const inputStyle = { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.separator, borderRadius: 12, borderCurve: "continuous" as const, padding: 14, fontSize: 16, color: colors.label };
const sectionStyle = { marginTop: 14, fontSize: 13, fontWeight: "700" as const, color: colors.secondaryLabel, textTransform: "uppercase" as const, letterSpacing: 0.5 };
