// Post-cook flow (Round 2) — reached after Cook Mode's "Done" or the instant
// "I made this" tap, with a recipeId route param. Two optional steps (plate
// photo, then difficulty rating + notes), each with a visible Skip, ending in
// exactly one logCook(...) call. Does NOT call pantry-provider's made() —
// pantry deduction already happened before navigating here (instant button,
// Cook Mode's final step), per the design spec's "Provider"/"Data flow"
// sections. See docs/superpowers/specs/2026-08-10-cook-journal-design.md
// ("UI" — Post-cook flow).
import { PlusGate } from "@/components/plus-gate";
import React, { useState } from "react";
import { Text, View, TextInput, Pressable, Image, ActivityIndicator } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { leave } from "@/components/leave";
import { useRecipes } from "@/components/recipes-provider";
import { useJournal } from "@/components/journal-provider";
import { colors } from "@/theme/colors";
import { Card, Chip, PrimaryButton, Screen } from "@/components/ui";

// Trailing slash matches the spec's `FileSystem.documentDirectory +
// "plate-photos/"` construction exactly.
const PHOTO_DIR = (FileSystem.documentDirectory ?? "") + "plate-photos/";

function haptic() { if (process.env.EXPO_OS === "ios") void Haptics.selectionAsync(); }

type Step = "photo" | "rating";

export default function PostCookScreen() {
  const router = useRouter();
  return <PlusGate feature="journal" onDismiss={() => leave(router)}><PostCook /></PlusGate>;
}

function PostCook() {
  const router = useRouter();
  const params = useLocalSearchParams<{ recipeId?: string | string[] }>();
  const recipeId = Array.isArray(params.recipeId) ? params.recipeId[0] : params.recipeId;
  const { recipes } = useRecipes();
  const { logCook } = useJournal();
  const recipe = recipes.find((r) => r.id === recipeId);

  const [step, setStep] = useState<Step>("photo");
  const [photoUri, setPhotoUri] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState<number | undefined>(undefined);
  const [notes, setNotes] = useState("");

  // Copies a picker-returned URI into the app's own document directory so
  // the journal only ever stores a stable file:// URI, never a transient
  // cache/content URI the OS can reclaim. Any failure here (permission
  // denied, disk full, unsupported platform) silently leaves photoUri unset
  // — photo capture must never block finishing the log, per the design
  // spec's "Error handling" section.
  const persistPhoto = async (uri: string) => {
    // Web/PWA: the picker returns a self-contained data: URL and there is no
    // document directory, so store it as-is (IndexedDB holds the journal).
    if (process.env.EXPO_OS === "web") {
      if (uri.startsWith("data:")) setPhotoUri(uri);
      return;
    }
    try {
      await FileSystem.makeDirectoryAsync(PHOTO_DIR, { intermediates: true });
      const extMatch = /\.(\w+)$/.exec(uri.split("?")[0]);
      const ext = extMatch ? extMatch[1] : "jpg";
      const dest = `${PHOTO_DIR}plate-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      await FileSystem.copyAsync({ from: uri, to: dest });
      setPhotoUri(dest);
    } catch {
      // Optional step — degrade to "no photo", never throw.
    }
  };

  const pick = async (source: "camera" | "library") => {
    setBusy(true);
    try {
      const perm = source === "camera"
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return;
      const result = source === "camera"
        ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
        : await ImagePicker.launchImageLibraryAsync({ quality: 0.7 });
      if (result.canceled || !result.assets?.[0]) return;
      await persistPhoto(result.assets[0].uri);
    } catch {
      // Permission prompts / picker itself can reject (e.g. simulator with
      // no camera) — same "no photo" degradation as persistPhoto above.
    } finally {
      setBusy(false);
    }
  };

  // Logs exactly once, whether every field is filled in or every step was
  // skipped. `rating`/`notes` are passed explicitly (not read off state)
  // so the "Skip" action on the rating step can log without them even if
  // the user had tentatively picked a star or typed something first.
  const finish = (extra?: { rating?: number; notes?: string }) => {
    if (recipe) {
      logCook(recipe, { photoUri, rating: extra?.rating, notes: extra?.notes });
    }
    if (process.env.EXPO_OS === "ios") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.dismissTo("/(cook)");
  };

  if (!recipe) {
    // recipeId didn't resolve to a known recipe (e.g. stale param) — nothing
    // to log against, so there's nothing useful this screen can do but back out.
    return (
      <Screen gap={12}>
        <Text style={{ color: colors.secondaryLabel, fontSize: 16 }}>Recipe not found.</Text>
        <PrimaryButton title="Close" onPress={() => router.dismissTo("/(cook)")} />
      </Screen>
    );
  }

  return (
    <Screen gap={16}>
      <Text selectable style={{ fontSize: 22, fontWeight: "800", color: colors.label }}>{recipe.title}</Text>

      {step === "photo" ? (
        <>
          <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
            Snap a photo of your finished plate — totally optional.
          </Text>
          <Card style={{ alignItems: "center", gap: 14 }}>
            {photoUri ? (
              <Image source={{ uri: photoUri }} style={{ width: "100%", aspectRatio: 1, borderRadius: 12 }} resizeMode="cover" />
            ) : (
              <View style={{ width: "100%", aspectRatio: 1, borderRadius: 12, backgroundColor: colors.background, alignItems: "center", justifyContent: "center" }}>
                {busy ? <ActivityIndicator color={colors.accent} /> : <Text style={{ color: colors.secondaryLabel, fontSize: 40 }}>📷</Text>}
              </View>
            )}
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
              <Chip label={busy ? "Working…" : "Take photo"} onPress={() => { if (busy) return; haptic(); void pick("camera"); }} />
              <Chip label="Choose from library" onPress={() => { if (busy) return; haptic(); void pick("library"); }} />
            </View>
          </Card>
          <PrimaryButton title="Continue" onPress={() => { haptic(); setStep("rating"); }} />
          <Pressable onPress={() => { haptic(); setStep("rating"); }} style={{ alignSelf: "center", paddingVertical: 8 }}>
            <Text style={{ color: colors.secondaryLabel, fontWeight: "700", fontSize: 16 }}>Skip</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
            How difficult was it to make? 1 = easy, 5 = challenging
          </Text>
          <View style={{ flexDirection: "row", gap: 10, justifyContent: "center" }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                onPress={() => { haptic(); setRating((cur) => (cur === n ? undefined : n)); }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel={`${n} out of 5`}
              >
                <Text style={{ fontSize: 34, color: rating != null && n <= rating ? colors.accent : colors.separator }}>★</Text>
              </Pressable>
            ))}
          </View>
          <Text style={lbl}>Notes (optional)</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="How'd it turn out? Any changes you'd make?"
            placeholderTextColor={colors.secondaryLabel as string}
            multiline
            style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.separator, borderRadius: 12, borderCurve: "continuous", padding: 14, fontSize: 16, color: colors.label, minHeight: 90, textAlignVertical: "top" }}
          />
          <PrimaryButton title="Finish" onPress={() => finish({ rating, notes: notes.trim() || undefined })} />
          <Pressable onPress={() => finish()} style={{ alignSelf: "center", paddingVertical: 8 }}>
            <Text style={{ color: colors.secondaryLabel, fontWeight: "700", fontSize: 16 }}>Skip</Text>
          </Pressable>
        </>
      )}
    </Screen>
  );
}

const lbl = { color: colors.secondaryLabel, fontWeight: "700" as const, fontSize: 13 };
