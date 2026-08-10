import React, { useState } from "react";
import { Text, TextInput, ScrollView, View } from "react-native";
import * as Haptics from "expo-haptics";
import { useShield } from "@/components/shield-provider";
import { checkLabelText, ShieldStatus, ShieldVerdict } from "@/domain/shield";
import { colors } from "@/theme/colors";
import { Card, PrimaryButton } from "@/components/ui";

// Same three-state palette as the Cook screen's ShieldBadge (colors.danger
// distinguishes "avoid" from "caution" instead of sharing warn's amber).
const STATUS_COPY: Record<ShieldStatus, { label: string; color: string }> = {
  safe: { label: "✓ Safe", color: colors.good },
  caution: { label: "⚠ Caution", color: colors.warn },
  avoid: { label: "⛔ Avoid", color: colors.danger },
};

export default function LabelCheck() {
  const { profile } = useShield();
  const [text, setText] = useState("");
  const [verdict, setVerdict] = useState<ShieldVerdict | null>(null);

  const check = () => {
    if (process.env.EXPO_OS === "ios") void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setVerdict(checkLabelText(text, profile));
  };

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 48 }}>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        Paste a packaged-food ingredient list and check it against your shield, independent of
        any recipe.
      </Text>

      <TextInput
        style={[inputStyle, { minHeight: 140, textAlignVertical: "top" }]}
        placeholder="Paste the ingredient list here…"
        placeholderTextColor={colors.secondaryLabel as string}
        value={text}
        onChangeText={setText}
        multiline
      />

      <PrimaryButton title="Check" onPress={check} disabled={!text.trim()} />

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
              No conflicts found with your shield.
            </Text>
          )}
        </Card>
      )}
    </ScrollView>
  );
}

const inputStyle = { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.separator, borderRadius: 12, borderCurve: "continuous" as const, padding: 14, fontSize: 16, color: colors.label };
