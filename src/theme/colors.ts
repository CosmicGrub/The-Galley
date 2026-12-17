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
  elevated: Platform.select({
    ios: Color.ios.tertiarySystemBackground,
    android: Color.android.dynamic.surfaceContainerHigh,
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
  accentHi: "#E8743B", // ember (gradient top)
  saffron: "#F2A541", // warm highlight
  good: "#3F7D5B",
  goodHi: "#5BA37A",
  warn: "#B8862F",
  danger: "#B3413F",
  onAccent: "#FFFFFF",

  // Translucent washes work on both light and dark surfaces.
  accentWash: "rgba(194, 86, 43, 0.14)",
  goodWash: "rgba(63, 125, 91, 0.16)",
  warnWash: "rgba(184, 134, 47, 0.18)",
  dangerWash: "rgba(179, 65, 63, 0.16)",
};

// CSS gradients (RN New Architecture `experimental_backgroundImage`). Static
// strings only, never Color/PlatformColor values.
export const gradients = {
  ember: `linear-gradient(135deg, ${colors.accentHi} 0%, ${colors.accent} 55%, #9E3F1C 100%)`,
  sunrise: `linear-gradient(120deg, ${colors.saffron} 0%, ${colors.accentHi} 45%, ${colors.accent} 100%)`,
  herb: `linear-gradient(135deg, ${colors.goodHi} 0%, ${colors.good} 100%)`,
  sheen: "linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 60%)",
};

// Layered, warm-tinted shadows read as "premium" without looking muddy in dark mode.
export const shadows = {
  soft: "0 1px 2px rgba(60, 30, 10, 0.06), 0 4px 14px rgba(60, 30, 10, 0.06)",
  lifted: "0 2px 4px rgba(60, 30, 10, 0.08), 0 12px 32px rgba(60, 30, 10, 0.12)",
  glow: "0 6px 20px rgba(194, 86, 43, 0.35)",
};
