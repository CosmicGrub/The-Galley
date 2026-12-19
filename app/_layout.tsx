import { NativeTabs } from "expo-router/unstable-native-tabs";
import { ThemeProvider, DarkTheme, DefaultTheme } from "expo-router/react-navigation";
import { useColorScheme } from "react-native";
import { PantryProvider } from "@/components/pantry-provider";
import { RecipesProvider } from "@/components/recipes-provider";
import { ShoppingProvider } from "@/components/shopping-provider";
import { ShieldProvider } from "@/components/shield-provider";
import { JournalProvider } from "@/components/journal-provider";
import { PlusProvider } from "@/components/plus-provider";
import { colors } from "@/theme/colors";

export default function RootLayout() {
  // Web uses Galley's fixed light palette (see theme/colors.ts), so keep
  // navigation chrome light there too instead of following the OS.
  const osScheme = useColorScheme();
  const scheme = process.env.EXPO_OS === "web" ? "light" : osScheme;
  return (
    <PlusProvider>
    <RecipesProvider>
      <PantryProvider>
        <ShoppingProvider>
          <ShieldProvider>
            <JournalProvider>
              <ThemeProvider value={scheme === "dark" ? DarkTheme : DefaultTheme}>
                <NativeTabs tintColor={colors.accent} minimizeBehavior="onScrollDown">
                  <NativeTabs.Trigger name="(cook)">
                    <NativeTabs.Trigger.Icon sf="fork.knife" md="restaurant" />
                    <NativeTabs.Trigger.Label>Cook</NativeTabs.Trigger.Label>
                  </NativeTabs.Trigger>
                  <NativeTabs.Trigger name="(pantry)">
                    <NativeTabs.Trigger.Icon sf="cabinet" md="kitchen" />
                    <NativeTabs.Trigger.Label>Pantry</NativeTabs.Trigger.Label>
                  </NativeTabs.Trigger>
                  <NativeTabs.Trigger name="(plan)">
                    <NativeTabs.Trigger.Icon sf="calendar" md="calendar_month" />
                    <NativeTabs.Trigger.Label>Plan</NativeTabs.Trigger.Label>
                  </NativeTabs.Trigger>
                  <NativeTabs.Trigger name="(tare)">
                    <NativeTabs.Trigger.Icon sf="cart" md="shopping_cart" />
                    <NativeTabs.Trigger.Label>Tare</NativeTabs.Trigger.Label>
                  </NativeTabs.Trigger>
                  <NativeTabs.Trigger name="(kitchen)">
                    <NativeTabs.Trigger.Icon sf="book" md="menu_book" />
                    <NativeTabs.Trigger.Label>Kitchen</NativeTabs.Trigger.Label>
                  </NativeTabs.Trigger>
                </NativeTabs>
              </ThemeProvider>
            </JournalProvider>
          </ShieldProvider>
        </ShoppingProvider>
      </PantryProvider>
    </RecipesProvider>
    </PlusProvider>
  );
}
