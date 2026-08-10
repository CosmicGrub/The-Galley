import { Platform } from "react-native";
import { Color } from "expo-router";

// Semantic system colors resolve on-device and auto-adapt to light/dark and
// accessibility settings (no separate dark hex tables). Brand accents are fixed
// hex on purpose — they're identity, not system colors. Web gets hex fallbacks.
export const colors = {
  background: Platform.select({
    ios: Color.ios.systemBackground,
    android: Color.android.dynamic.surface,
    default: "#FBF7F0",
  })!,
  card: Platform.select({
    ios: Color.ios.secondarySystemBackground,
    android: Color.android.dynamic.surfaceContainer,
    default: "#FFFFFF",
  })!,
  label: Platform.select({
    ios: Color.ios.label,
    android: Color.android.dynamic.onSurface,
    default: "#2A2520",
  })!,
  secondaryLabel: Platform.select({
    ios: Color.ios.secondaryLabel,
    android: Color.android.dynamic.onSurfaceVariant,
    default: "#7A726A",
  })!,
  separator: Platform.select({
    ios: Color.ios.separator,
    android: Color.android.dynamic.outlineVariant,
    default: "#EAE3D8",
  })!,

  // Brand — fixed across themes.
  accent: "#C2562B", // burnt orange
  good: "#3F7D5B",
  warn: "#B8862F",
  danger: "#B3413F",
  onAccent: "#FFFFFF",
};
