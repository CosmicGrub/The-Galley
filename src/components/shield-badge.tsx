// What Allergen Shield found for a recipe or swap. Tap for the reasons.
// "No match" is deliberately neutral, not a green tick: Galley only reads
// ingredient names, so it can never promise that something is safe.
import React, { useState } from "react";
import { ColorValue, Pressable, Text, View } from "react-native";
import { ShieldStatus, ShieldVerdict } from "@/domain/shield";
import { useShield } from "@/components/shield-provider";
import { BottomSheet } from "@/components/ui";
import { haptics } from "@/components/haptics";
import { colors } from "@/theme/colors";

export const SHIELD_META: Record<ShieldStatus, { label: string; spoken: string; icon: string; bg: ColorValue; fg: ColorValue }> = {
  safe: { label: "No match", spoken: "no known match", icon: "🛡", bg: colors.card, fg: colors.secondaryLabel },
  caution: { label: "Check first", spoken: "check first", icon: "!", bg: colors.warn, fg: colors.onAccent },
  avoid: { label: "Avoid", spoken: "avoid", icon: "✕", bg: colors.danger, fg: colors.onAccent },
};
export const NO_MATCH_COPY = "Nothing here matches your shield. Galley only reads ingredient names, so always check the label too.";

export function ShieldBadge({ title, verdict }: { title: string; verdict: ShieldVerdict }) {
  const { active } = useShield();
  const [open, setOpen] = useState(false);
  if (!active) return null; // nothing in the shield, so nothing was checked
  const meta = SHIELD_META[verdict.status];
  const reasons = verdict.reasons.length ? verdict.reasons : [NO_MATCH_COPY];

  return (
    <>
      <Pressable
        onPress={() => { haptics.select(); setOpen(true); }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Shield: ${meta.spoken}. Show details.`}
        style={{
          flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start",
          paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderCurve: "continuous",
          backgroundColor: meta.bg, borderWidth: 1, borderColor: colors.separator,
        }}
      >
        <Text style={{ fontSize: 12, fontWeight: "800", color: meta.fg }}>{meta.icon}</Text>
        <Text style={{ fontSize: 12, fontWeight: "700", color: meta.fg }}>{meta.label}</Text>
      </Pressable>
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={title} accessibilityLabel={`Shield details for ${title}`}>
        <View style={{ gap: 6 }}>
          {reasons.map((line) => (
            <Text key={line} selectable style={{ color: colors.label, fontSize: 15, lineHeight: 21 }}>{"• "}{line}</Text>
          ))}
        </View>
        <Pressable onPress={() => setOpen(false)} accessibilityRole="button" style={{ alignSelf: "center", paddingVertical: 10, paddingHorizontal: 20 }}>
          <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 16 }}>Close</Text>
        </Pressable>
      </BottomSheet>
    </>
  );
}
