import { Stack } from "expo-router/stack";
import { TabStack } from "@/components/tab-stack";

export default function Layout() {
  return (
    <TabStack title="Pantry">
      <Stack.Screen
        name="scan"
        options={{ title: "Scan", presentation: "modal", headerLargeTitle: false }}
      />
      <Stack.Screen
        name="shield"
        options={{ title: "Allergen Shield", presentation: "modal", headerLargeTitle: false }}
      />
      <Stack.Screen
        name="label-check"
        options={{ title: "Check a Label", presentation: "modal", headerLargeTitle: false }}
      />
    </TabStack>
  );
}
