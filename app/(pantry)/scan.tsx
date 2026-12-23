import React, { useEffect, useRef, useState } from "react";
import { Linking, Text, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";
import { useRouter } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { leave } from "@/components/leave";
import { usePantry } from "@/components/pantry-provider";
import { colors, shadows } from "@/theme/colors";
import { enterHero, fadeIn } from "@/theme/motion";
import { useBreakpoint } from "@/theme/layout";
import { haptics } from "@/components/haptics";
import { prepareWebScanner } from "@/components/web-scanner";
import {
  Card, HeroCard, PrimaryButton, SecondaryButton, Screen, SectionLabel, EmptyState, Columns,
} from "@/components/ui";
import {
  BarcodeMemory, cleanProductName, isGtin, lookupLocal, normalizeCode, placeholderFor, rememberBarcode,
} from "@/domain/barcode";
import { loadBarcodeMemory, saveBarcodeMemory } from "@/store/storage";

type Source = "memory" | "online" | "unknown";
interface Found { code: string; name: string; source: Source }

const SOURCE_COPY: Record<Source, string> = {
  memory: "Remembered from a past scan, no network needed",
  online: "Found on Open Food Facts. Edit the name if you like",
  unknown: "Not recognised. Give it a name and Galley will remember it",
};

// Barcode add, offline first: (1) on-device memory of codes you've named before,
// (2) Open Food Facts (open data, 4 s timeout), (3) a placeholder you rename.
// Whatever name you confirm is remembered for next time.
export default function Scan() {
  const router = useRouter();
  const { add } = usePantry();
  const { isWide, width } = useBreakpoint();
  const [permission, requestPermission] = useCameraPermissions();
  const [memory, setMemory] = useState<BarcodeMemory>({});
  const [found, setFound] = useState<Found | null>(null);
  const [name, setName] = useState("");
  const [looking, setLooking] = useState(false);
  const [manual, setManual] = useState("");
  const busy = useRef(false);

  useEffect(() => {
    loadBarcodeMemory().then(setMemory).catch(() => {});
    void prepareWebScanner(); // web: self-hosted barcode decoder for Safari (no-op on native)
  }, []);

  const onScanned = async ({ data }: { data: string }) => {
    if (busy.current || found) return;
    busy.current = true;
    haptics.success();
    const code = normalizeCode(data) ?? data;
    const local = lookupLocal(memory, data);
    if (local) {
      setFound({ code, name: local, source: "memory" }); setName(local);
      return;
    }
    let result: Found = { code, name: placeholderFor(data), source: "unknown" };
    // Only numeric retail codes exist in Open Food Facts; other codes go straight to naming.
    if (!isGtin(code)) {
      setFound(result); setName("");
      return;
    }
    setLooking(true);
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}?fields=product_name,generic_name`,
        // Browsers own the User-Agent and a custom one forces a CORS preflight, so the PWA sends none.
        { signal: ctrl.signal, headers: process.env.EXPO_OS === "web" ? undefined : { "User-Agent": "Galley/0.8.0 (offline-first kitchen app)" } },
      );
      clearTimeout(t);
      const json = await res.json();
      const pname = cleanProductName(json?.product?.product_name) ?? cleanProductName(json?.product?.generic_name);
      if (pname) result = { code, name: pname, source: "online" };
    } catch {
      // offline, slow or not found: keep the placeholder
    }
    setLooking(false);
    setFound(result);
    setName(result.source === "unknown" ? "" : result.name);
  };

  const confirm = () => {
    if (!found) return;
    const n = name.trim() || found.name;
    // Don't teach the memory a placeholder ("item 1234"); only real names.
    if (name.trim() || found.source !== "unknown") {
      setMemory((cur) => rememberBarcode(cur, found.code, n));
      // Add to what's saved, not to this screen's copy, which may not have loaded.
      loadBarcodeMemory().then((m) => saveBarcodeMemory(rememberBarcode(m, found.code, n))).catch(() => {});
    }
    haptics.success();
    add(n);
    leave(router);
  };

  const scanAgain = () => { haptics.tap(); setFound(null); setName(""); busy.current = false; };

  const camH = Math.min(isWide ? 420 : width * 0.9, 460);

  const cameraPanel = permission?.granted ? (
    <View style={{
      height: camH, borderRadius: 24, borderCurve: "continuous", overflow: "hidden",
      backgroundColor: "#000", boxShadow: shadows.lifted,
    }}>
      <CameraView
        style={{ flex: 1 }}
        barcodeScannerSettings={{ barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128"] }}
        onBarcodeScanned={found ? undefined : onScanned}
      />
      {/* Reticle */}
      <View pointerEvents="none" style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center" }}>
        <View style={{
          width: "72%", height: "34%", borderRadius: 18, borderCurve: "continuous",
          borderWidth: 3, borderColor: found ? colors.good : "rgba(255,255,255,0.9)",
        }} />
        <Text style={{ marginTop: 14, color: "#fff", fontWeight: "700", fontSize: 15, textShadowColor: "rgba(0,0,0,0.6)", textShadowRadius: 6 }}>
          {looking ? "Looking it up…" : found ? "Got it" : "Point at a barcode"}
        </Text>
      </View>
    </View>
  ) : permission && !permission.canAskAgain ? (
    <EmptyState
      emoji="📷"
      title="Camera is blocked"
      body={process.env.EXPO_OS === "web"
        ? "Allow the camera for this site in your browser's settings, then reload. You can still add items by hand."
        : "Allow the camera for Galley in your phone's settings. You can still add items by hand."}
      action={process.env.EXPO_OS === "web" ? undefined : <PrimaryButton title="Open settings" onPress={() => void Linking.openSettings()} />}
    />
  ) : (
    <EmptyState
      emoji="📷"
      title="Scan groceries in a second"
      body="Camera access lets you scan a barcode. Nothing leaves your phone except the code itself, and only the first time Galley sees it."
      action={<PrimaryButton title="Enable camera" onPress={requestPermission} />}
    />
  );

  const resultPanel = found ? (
    <Animated.View entering={enterHero()} style={{ gap: 12 }}>
      <HeroCard
        tone={found.source === "unknown" ? "sunrise" : "herb"}
        header={
          <>
            <Text style={eyebrow}>{found.source === "memory" ? "Known item" : found.source === "online" ? "Product found" : "New barcode"}</Text>
            <Text selectable style={{ color: colors.onAccent, fontSize: 24, fontWeight: "900" }}>
              {name.trim() || found.name}
            </Text>
            <Text selectable style={{ color: "rgba(255,255,255,0.85)", fontVariant: ["tabular-nums"] }}>{found.code}</Text>
          </>
        }
      >
        <View style={{ gap: 10 }}>
          <Text style={{ color: colors.secondaryLabel, fontSize: 14 }}>{SOURCE_COPY[found.source]}</Text>
          <TextInput
            style={inputStyle}
            value={name}
            onChangeText={setName}
            placeholder={found.name}
            placeholderTextColor={colors.secondaryLabel as string}
            autoCapitalize="none"
            returnKeyType="done"
            onSubmitEditing={confirm}
            accessibilityLabel="Item name"
          />
          <PrimaryButton title={`Add “${name.trim() || found.name}”`} onPress={confirm} />
          <SecondaryButton title="Scan another" onPress={scanAgain} />
        </View>
      </HeroCard>
    </Animated.View>
  ) : (
    <Animated.View entering={fadeIn}>
      <Card style={{ gap: 10 }}>
        <SectionLabel>Or add by hand</SectionLabel>
        <TextInput
          style={inputStyle}
          placeholder="Item name" placeholderTextColor={colors.secondaryLabel as string}
          value={manual} onChangeText={setManual} returnKeyType="done" autoCapitalize="none"
          accessibilityLabel="Item name"
          onSubmitEditing={() => { if (manual.trim()) { haptics.tap(); add(manual.trim()); leave(router); } }}
        />
        <PrimaryButton
          title={manual.trim() ? `Add “${manual.trim()}”` : "Add"}
          disabled={!manual.trim()}
          onPress={() => { haptics.tap(); add(manual.trim()); leave(router); }}
        />
        <Text style={{ color: colors.secondaryLabel, fontSize: 13 }}>
          {Object.keys(memory).length} barcode{Object.keys(memory).length === 1 ? "" : "s"} remembered on this device.
        </Text>
      </Card>
    </Animated.View>
  );

  return (
    <Screen>
      <Columns leftWidth={0.55} left={cameraPanel} right={resultPanel} />
    </Screen>
  );
}

const eyebrow = { color: "rgba(255,255,255,0.88)", fontSize: 12, fontWeight: "800" as const, textTransform: "uppercase" as const, letterSpacing: 0.9 };
const inputStyle = {
  backgroundColor: colors.background, borderWidth: 1, borderColor: colors.separator, borderRadius: 14,
  borderCurve: "continuous" as const, padding: 14, fontSize: 16, color: colors.label,
};
