import * as Haptics from "expo-haptics";

// Centralised haptics (iOS only, per EXPO_GUIDELINES). Fire-and-forget.
const ios = () => process.env.EXPO_OS === "ios";
export const haptics = {
  select: () => { if (ios()) void Haptics.selectionAsync(); },
  tap: () => { if (ios()) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); },
  thud: () => { if (ios()) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); },
  success: () => { if (ios()) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); },
  warn: () => { if (ios()) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning); },
};
