import React, { useRef, useState } from "react";
import { Text, View, TextInput, Pressable } from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { leave } from "@/components/leave";
import { useRecipes } from "@/components/recipes-provider";
import { CookingMethod, Recipe } from "@/domain/types";
import { parseIngredientLine } from "@/domain/parse";
import { colors } from "@/theme/colors";
import { Chip, PrimaryButton, Screen } from "@/components/ui";

const METHODS: CookingMethod[] = ["stove", "oven", "air-fryer", "microwave", "toaster-oven", "no-cook"];

export default function NewRecipe() {
  const router = useRouter();
  const { addRecipe } = useRecipes();
  const [title, setTitle] = useState("");
  const [servings, setServings] = useState("2");
  const [minutes, setMinutes] = useState("20");
  const [methods, setMethods] = useState<CookingMethod[]>(["stove"]);
  const [ingredients, setIngredients] = useState("");
  const [steps, setSteps] = useState("");

  const saved = useRef(false);

  const save = () => {
    if (!title.trim() || saved.current) return;
    saved.current = true; // a second tap while the screen closes must not add it twice
    const ing = ingredients.split("\n").map(parseIngredientLine).filter(Boolean) as Recipe["ingredients"];
    const recipe: Recipe = {
      id: "user-" + title.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + Date.now().toString(36),
      title: title.trim(),
      servings: Math.max(1, parseInt(servings) || 1),
      minutes: Math.max(1, parseInt(minutes) || 1),
      tags: ["user"],
      method: methods,
      ingredients: ing,
      steps: steps.split("\n").map((s) => s.trim()).filter(Boolean),
    };
    if (process.env.EXPO_OS === "ios") void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addRecipe(recipe);
    leave(router);
  };

  return (
    <Screen gap={12}>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        Add a dish you actually cook — it joins the matcher so Cook can suggest it from your fridge.
      </Text>
      <Field label="Title" value={title} onChangeText={setTitle} placeholder="Grandma's chili" />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><Field label="Serves" value={servings} onChangeText={setServings} keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Minutes" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" /></View>
      </View>
      <Text style={lbl}>Method</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {METHODS.map((m) => (
          <Chip key={m} label={m} tone={methods.includes(m) ? "accent" : "default"} onPress={() => setMethods((c) => c.includes(m) ? c.filter((x) => x !== m) : [...c, m])} />
        ))}
      </View>
      <Field label="Ingredients (one per line: '200 g pasta')" value={ingredients} onChangeText={setIngredients} multiline placeholder={"200 g pasta\n2 egg\nsalt"} />
      <Field label="Steps (one per line)" value={steps} onChangeText={setSteps} multiline placeholder={"Boil pasta\nMix everything"} />
      <PrimaryButton title="Save recipe" onPress={save} disabled={!title.trim()} />
    </Screen>
  );
}

function Field(props: { label: string; value: string; onChangeText: (s: string) => void; placeholder?: string; multiline?: boolean; keyboardType?: any }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={lbl}>{props.label}</Text>
      <TextInput
        value={props.value} onChangeText={props.onChangeText} placeholder={props.placeholder}
        placeholderTextColor={colors.secondaryLabel as string} multiline={props.multiline} keyboardType={props.keyboardType}
        style={{ backgroundColor: colors.card, borderWidth: 1, borderColor: colors.separator, borderRadius: 12, borderCurve: "continuous", padding: 14, fontSize: 16, color: colors.label, minHeight: props.multiline ? 90 : undefined, textAlignVertical: props.multiline ? "top" : "center" }}
      />
    </View>
  );
}
const lbl = { color: colors.secondaryLabel, fontWeight: "700" as const, fontSize: 13 };
