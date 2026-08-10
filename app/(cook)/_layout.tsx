import { Stack } from "expo-router/stack";
import { TabStack } from "@/components/tab-stack";

export default function Layout() {
  return (
    <TabStack title="Cook">
      <Stack.Screen
        name="new-recipe"
        options={{
          title: "Add recipe",
          presentation: "formSheet",
          sheetGrabberVisible: true,
          sheetAllowedDetents: [0.6, 1.0],
          headerLargeTitle: false,
        }}
      />
    </TabStack>
  );
}
