import React from "react";
import { Stack } from "expo-router/stack";
import { colors } from "@/theme/colors";

const ios = process.env.EXPO_OS === "ios";
const web = process.env.EXPO_OS === "web";

// One large-title stack config reused by every tab group. Extra screens (modals,
// form sheets) can be passed as children so their presentation lives in the layout.
// Large titles and automatic insets under a transparent header are iOS-only
// (contentInsetAdjustmentBehavior does nothing elsewhere), so Android and web get
// a solid, compact header that content sits below.
export function TabStack({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <Stack
      screenOptions={{
        headerTransparent: ios,
        headerShadowVisible: false,
        headerLargeTitleShadowVisible: false,
        headerLargeStyle: { backgroundColor: "transparent" },
        headerTitleStyle: { color: colors.label as string },
        headerLargeTitle: ios,
        ...(ios ? null : { headerStyle: { backgroundColor: colors.background as string } }),
        ...(web ? { headerTitleAlign: "left" as const,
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
