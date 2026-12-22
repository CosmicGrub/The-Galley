import React from "react";
import { Stack } from "expo-router/stack";
import { colors } from "@/theme/colors";

const web = process.env.EXPO_OS === "web";

// One large-title stack config reused by every tab group. Extra screens (modals,
// form sheets) can be passed as children so their presentation lives in the layout.
// Web (PWA on iOS / Windows / Linux) has no native large titles or transparent
// header insets, so it gets a solid, compact header that content sits below.
export function TabStack({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <Stack
      screenOptions={{
        headerTransparent: !web,
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        headerLargeStyle: { backgroundColor: "transparent" },
        headerTitleStyle: { color: colors.label as string },
        headerLargeTitle: !web,
        ...(web ? { headerStyle: { backgroundColor: colors.background as string },
          headerTitleAlign: "left" as const,
          headerTitleStyle: { color: colors.label as string, fontSize: 22, fontWeight: "700" as const } } : null),
        headerBlurEffect: "none",
        headerBackButtonDisplayMode: "minimal",
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title }} />
      {children}
    </Stack>
  );
}
