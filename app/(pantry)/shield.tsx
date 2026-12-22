import React, { useState } from "react";
import { Text, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";
import { useShield } from "@/components/shield-provider";
import { ALLERGEN_LABEL } from "@/data/allergens";
import { AllergenId, Severity } from "@/domain/shield";
import { colors } from "@/theme/colors";
import { enterItem, fadeIn, fadeOut, layout } from "@/theme/motion";
import { haptics } from "@/components/haptics";
import { Card, Chip, PrimaryButton, Screen, Grid, Segmented, SectionLabel, LinkText } from "@/components/ui";

const ALLERGEN_IDS = Object.keys(ALLERGEN_LABEL) as AllergenId[];

export default function Shield() {
  const { profile, toggleAvoid, setSeverity, addCustomRule, removeCustomRule } = useShield();
  const [term, setTerm] = useState("");
  const [action, setAction] = useState<"warn" | "block">("warn");

  const addRule = () => {
    const t = term.trim();
    if (!t) return;
    haptics.select();
    addCustomRule({ term: t, action });
    setTerm("");
    setAction("warn");
  };

  return (
    <Screen gap={12}>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        Recipes matching what you avoid get filtered or badged in Cook. "Avoid" excludes a
        recipe outright; "Caution" still shows it, flagged.
      </Text>

      <SectionLabel>Allergens{profile.avoid.length ? ` · avoiding ${profile.avoid.length}` : ""}</SectionLabel>
      <Grid max={2} gap={10}>
        {ALLERGEN_IDS.map((id, i) => {
          const active = profile.avoid.includes(id);
          const severity: Severity = profile.severities[id] ?? "avoid";
          return (
            <Animated.View key={id} entering={enterItem(i)} layout={layout}>
            <Card style={{ padding: 14, gap: 10, borderColor: active ? colors.accent : undefined, backgroundColor: active ? colors.accentWash : undefined }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                <Text style={{ color: colors.label, fontSize: 16, fontWeight: "700", flex: 1 }}>{ALLERGEN_LABEL[id]}</Text>
                <Chip label={active ? "🛡 Avoiding" : "Not avoiding"} selected={active}
                  accessibilityLabel={`${ALLERGEN_LABEL[id]}: ${active ? "avoiding" : "not avoiding"}`}
                  onPress={() => toggleAvoid(id)} />
              </View>
              {active && (
                <Animated.View entering={fadeIn} exiting={fadeOut}>
                  <Segmented
                    accessibilityLabel={`${ALLERGEN_LABEL[id]} severity`}
                    options={[{ label: "Caution (flag it)", value: "caution" }, { label: "Avoid (hide it)", value: "avoid" }]}
                    value={severity}
                    onChange={(v) => setSeverity(id, v === "caution" ? "caution" : undefined)}
                  />
                </Animated.View>
              )}
            </Card>
            </Animated.View>
          );
        })}
      </Grid>

      <SectionLabel>Custom rules</SectionLabel>
      <Text style={{ color: colors.secondaryLabel, fontSize: 13 }}>
        Match a specific ingredient, brand, or additive not covered above. "Block" behaves like
        avoid; "Warn" behaves like caution.
      </Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput
          style={[inputStyle, { flex: 1, minWidth: 0 }]}
          placeholder="e.g. red 40"
          placeholderTextColor={colors.secondaryLabel as string}
          value={term}
          onChangeText={setTerm}
          onSubmitEditing={addRule}
          returnKeyType="done"
        />
      </View>
      <Segmented
        accessibilityLabel="Rule action"
        options={[{ label: "Warn", value: "warn" }, { label: "Block", value: "block" }]}
        value={action}
        onChange={(v) => setAction(v as "warn" | "block")}
      />
      <PrimaryButton title="Add rule" onPress={addRule} disabled={!term.trim()} />

      {profile.customRules.length > 0 && (
        <Animated.View layout={layout} style={{ marginTop: 6 }}>
          {profile.customRules.map((rule, i) => (
            <Animated.View key={`${rule.term}-${i}`} entering={fadeIn} exiting={fadeOut} layout={layout}
              style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center",
                paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.separator }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text selectable style={{ color: colors.label, fontSize: 16 }}>{rule.term}</Text>
                <Chip label={rule.action} tone={rule.action === "block" ? "accent" : "warn"} />
              </View>
              <LinkText title="✕" muted accessibilityLabel={`Remove rule ${rule.term}`} onPress={() => { haptics.select(); removeCustomRule(i); }} />
            </Animated.View>
          ))}
        </Animated.View>
      )}
    </Screen>
  );
}

const inputStyle = { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.separator, borderRadius: 12, borderCurve: "continuous" as const, padding: 14, fontSize: 16, color: colors.label };

