import React from "react";
import { Stack } from "expo-router/stack";
import { colors } from "@/theme/colors";

// One large-title stack config reused by every tab group. Extra screens (modals,
// form sheets) can be passed as children so their presentation lives in the layout.
export function TabStack({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <Stack
      screenOptions={{
        headerTransparent: true,
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        headerLargeStyle: { backgroundColor: "transparent" },
        headerTitleStyle: { color: colors.label as string },
        headerLargeTitle: true,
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
