import React from "react";
import { Text, Pressable, View, ViewStyle } from "react-native";
import { colors } from "@/theme/colors";

export function Chip({ label, onPress, tone = "default" }:
  { label: string; onPress?: () => void; tone?: "default" | "accent" | "warn" }) {
  const bg = tone === "accent" ? colors.accent : tone === "warn" ? colors.warn : colors.card;
  const fg = tone === "default" ? colors.label : colors.onAccent;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 20,
        borderCurve: "continuous",
        borderWidth: 1,
        borderColor: colors.separator,
        backgroundColor: bg,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text style={{ color: fg, fontSize: 14, fontWeight: "600" }}>{label}</Text>
    </Pressable>
  );
}

export function PrimaryButton({ title, onPress, disabled }:
  { title: string; onPress?: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => ({
        backgroundColor: colors.accent,
        paddingVertical: 15,
        borderRadius: 14,
        borderCurve: "continuous",
        alignItems: "center",
        opacity: disabled ? 0.4 : pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ color: colors.onAccent, fontWeight: "700", fontSize: 16 }}>{title}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderRadius: 16,
          borderCurve: "continuous",
          padding: 18,
          borderWidth: 1,
          borderColor: colors.separator,
          boxShadow: "0 1px 3px rgba(0,0,0,0.06)",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
