import React, { useState } from "react";
import { Text, View, Pressable, TextInput } from "react-native";
import { useRouter } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { usePantry } from "@/components/pantry-provider";
import { colors } from "@/theme/colors";
import { PrimaryButton } from "@/components/ui";

// Offline barcode add. Galley has no product database (stays offline-first), so a
// scanned code is added as a placeholder you can rename — or just type the item.
export default function Scan() {
  const router = useRouter();
  const { add } = usePantry();
  const [permission, requestPermission] = useCameraPermissions();
  const [manual, setManual] = useState("");

  const [busy, setBusy] = useState(false);

  // Look the barcode up against Open Food Facts (open data). Offline-first: if the
  // request fails or there's no network, fall back to a renameable placeholder.
  const onScanned = async ({ data }: { data: string }) => {
    if (busy) return;
    setBusy(true);
    if (process.env.EXPO_OS === "ios") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    let name = `item ${data.slice(-4)}`;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(`https://world.openfoodfacts.org/api/v0/product/${data}.json`, { signal: ctrl.signal });
      clearTimeout(t);
      const json = await res.json();
      const pname = json?.product?.product_name || json?.product?.generic_name;
      if (pname && typeof pname === "string") name = pname.trim().slice(0, 40);
    } catch {
      // offline or not found — keep the placeholder
    }
    add(name);
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {permission?.granted ? (
        <CameraView
          style={{ flex: 1 }}
          barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128"] }}
          onBarcodeScanned={onScanned}
        />
      ) : (
        <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 14 }}>
          <Text selectable style={{ color: colors.label, fontSize: 17, lineHeight: 24 }}>
            Camera access lets you scan a barcode to add an item. You can also just type it.
          </Text>
          <PrimaryButton title="Enable camera" onPress={requestPermission} />
        </View>
      )}

      <View style={{ padding: 20, gap: 10, backgroundColor: colors.background }}>
        <Text style={{ color: colors.secondaryLabel, fontWeight: "600" }}>Or add by hand</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TextInput
            style={{ flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.separator, borderRadius: 12, borderCurve: "continuous", padding: 14, fontSize: 16, color: colors.label }}
            placeholder="Item name" placeholderTextColor={colors.secondaryLabel as string}
            value={manual} onChangeText={setManual} returnKeyType="done"
            onSubmitEditing={() => { if (manual.trim()) { add(manual.trim()); router.back(); } }}
          />
        </View>
      </View>
    </View>
  );
}
