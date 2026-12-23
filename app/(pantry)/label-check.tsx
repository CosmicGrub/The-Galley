import React, { useState } from "react";
import { ColorValue, Text, TextInput, View } from "react-native";
import { haptics } from "@/components/haptics";
import { NO_MATCH_COPY } from "@/components/shield-badge";
import { useShield } from "@/components/shield-provider";
import { checkLabelText, ShieldStatus, ShieldVerdict } from "@/domain/shield";
import { colors } from "@/theme/colors";
import { Card, PrimaryButton, Screen } from "@/components/ui";

// Same three states as ShieldBadge (colors.danger
// distinguishes "avoid" from "caution" instead of sharing warn's amber).
const STATUS_COPY: Record<ShieldStatus, { label: string; color: ColorValue }> = {
  safe: { label: "No known match", color: colors.label },
  caution: { label: "⚠ Check first", color: colors.warn },
  avoid: { label: "⛔ Avoid", color: colors.danger },
};

export default function LabelCheck() {
  const { profile, status, active } = useShield();
  const [text, setText] = useState("");
  const [verdict, setVerdict] = useState<ShieldVerdict | null>(null);

  const check = () => {
    haptics.tap();
    setVerdict(checkLabelText(text, profile));
  };

  return (
    <Screen gap={12}>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        Paste a packaged-food ingredient list and check it against your shield, independent of
        any recipe.
      </Text>

      <TextInput
        style={[inputStyle, { minHeight: 140, textAlignVertical: "top" }]}
        placeholder="Paste the ingredient list here…"
        placeholderTextColor={colors.secondaryLabel as string}
        value={text}
        onChangeText={(t) => { setText(t); setVerdict(null); }}
        accessibilityLabel="Ingredient list"
        multiline
      />

      <PrimaryButton title="Check" onPress={check} disabled={!text.trim() || status !== "ready" || !active} />
      {status === "failed" && <Text style={noteStyle}>Galley couldn't read your shield, so it can't check labels. Close and reopen the app.</Text>}
      {!active && <Text style={noteStyle}>Your shield is empty. Pick what you avoid in Shield first, then check a label.</Text>}

      {verdict && (
        <Card>
          <Text style={{ color: STATUS_COPY[verdict.status].color, fontSize: 20, fontWeight: "800" }}>
            {STATUS_COPY[verdict.status].label}
          </Text>
          {verdict.reasons.length > 0 ? (
            <View style={{ marginTop: 10, gap: 6 }}>
              {verdict.reasons.map((r, i) => (
                <Text key={i} selectable style={{ color: colors.label, fontSize: 15, lineHeight: 21 }}>{"• "}{r}</Text>
              ))}
            </View>
          ) : (
            <Text style={{ color: colors.secondaryLabel, marginTop: 10, fontSize: 15 }}>
              {NO_MATCH_COPY}
            </Text>
          )}
        </Card>
      )}
    </Screen>
  );
}

const noteStyle = { color: colors.warn, fontSize: 15, fontWeight: "600" as const };
const inputStyle = { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.separator, borderRadius: 12, borderCurve: "continuous" as const, padding: 14, fontSize: 16, color: colors.label };
