import { Stack } from "expo-router/stack";
import { TabStack } from "@/components/tab-stack";

export default function Layout() {
  return (
    <TabStack title="Pantry">
      <Stack.Screen
        name="scan"
        options={{ title: "Scan", presentation: "modal", headerLargeTitle: false }}
      />
    </TabStack>
  );
}
