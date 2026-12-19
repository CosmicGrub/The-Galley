import React, { useMemo, useState } from "react";
import { Text, TextInput, View } from "react-native";
import Animated from "react-native-reanimated";
import { Link } from "expo-router";
import { usePantry } from "@/components/pantry-provider";
import { colors } from "@/theme/colors";
import { layout } from "@/theme/motion";
import { haptics } from "@/components/haptics";
import {
  Card, Chip, PrimaryButton, SecondaryButton, Screen, Columns, SectionLabel, LinkText, PressableScale,
  EmptyState, BottomSheet, Stepper,
} from "@/components/ui";
import { PantryItem, Unit } from "@/domain/types";
import { daysLeft, expiryLabel, withExpiryDays } from "@/domain/expiry";

const UNITS = ["count", "g", "ml", "cup", "tbsp"];
const COMMON = ["egg", "pasta", "rice", "garlic", "onion", "butter", "cheese",
  "canned tomatoes", "chickpeas", "bacon", "green onion", "lemon"];

const QUICK_EXPIRY: { label: string; days: number | null }[] = [
  { label: "Today", days: 0 }, { label: "3 days", days: 3 }, { label: "1 week", days: 7 },
  { label: "2 weeks", days: 14 }, { label: "1 month", days: 30 }, { label: "No expiry", days: null },
];

export default function Pantry() {
  const { pantry, add, remove, update } = usePantry();
  const [editing, setEditing] = useState<PantryItem | null>(null);
  const [text, setText] = useState("");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState<string | null>(null);

  const addItem = (name: string) => {
    if (!name.trim()) return;
    haptics.tap();
    const n = parseFloat(qty);
    const opts = !isNaN(n) ? { qty: n, unit: (unit as any) ?? "count" } : undefined;
    add(name, opts); // provider auto-fills expiry from the shelf-life table when known
    setQty(""); setUnit(null);
  };
  const submit = () => { addItem(text); setText(""); };

  // Expiring first (soonest at the top), then everything else alphabetically.
  const { soon, rest } = useMemo(() => {
    const withDays = pantry.map((p) => ({ p, d: daysLeft(p.expiresAt) }));
    const soon = withDays.filter((x) => x.d != null && x.d <= 3).sort((a, b) => a.d! - b.d!);
    const rest = withDays.filter((x) => !(x.d != null && x.d <= 3)).sort((a, b) => a.p.name.localeCompare(b.p.name));
    return { soon, rest };
  }, [pantry]);

  const openEditor = (p: PantryItem) => { haptics.select(); setEditing(p); };

  const addPanel = (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput
          style={[inputStyle, { flex: 1, minWidth: 0 }]}
          placeholder="Add an ingredient…"
          placeholderTextColor={colors.secondaryLabel as string}
          value={text}
          onChangeText={setText}
          onSubmitEditing={submit}
          returnKeyType="done"
          autoCapitalize="none"
          accessibilityLabel="Ingredient name"
        />
        <Link href="/scan" asChild>
          <PressableScale accessibilityRole="button" accessibilityLabel="Scan a barcode" style={scanBtn}>
            <Text style={{ color: colors.accent, fontWeight: "800" }}>Scan</Text>
          </PressableScale>
        </Link>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <Text style={{ color: colors.secondaryLabel, fontWeight: "700", fontSize: 13 }}>Amount</Text>
        <TextInput
          style={[inputStyle, { width: 74, paddingVertical: 8 }]}
          placeholder="qty" placeholderTextColor={colors.secondaryLabel as string}
          value={qty} onChangeText={setQty} keyboardType="decimal-pad"
          accessibilityLabel="Quantity (optional)"
        />
        {UNITS.map((u) => (
          <Chip key={u} label={u} selected={unit === u} onPress={() => setUnit(unit === u ? null : u)} />
        ))}
      </View>
      <PrimaryButton title={text.trim() ? `Add “${text.trim()}”` : "Add"} disabled={!text.trim()} onPress={submit} />

      <SectionLabel>Quick add</SectionLabel>
      <Animated.View layout={layout} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {COMMON.filter((c) => !pantry.some((p) => p.name.toLowerCase() === c)).map((c) => (
          <Chip key={c} animated tone="soft" label={`+ ${c}`} onPress={() => addItem(c)} />
        ))}
      </Animated.View>

      <View style={{ flexDirection: "row", gap: 18, flexWrap: "wrap" }}>
        <Link href="/shield" asChild><LinkText title="🛡 Allergen Shield →" /></Link>
        <Link href="/label-check" asChild><LinkText title="Check a label →" /></Link>
      </View>
    </Card>
  );

  const listPanel = pantry.length === 0 ? (
    <EmptyState emoji="🥕" title="Nothing here yet"
      body="Add what's in your fridge and cupboards. Perishables get an expiry date automatically so Cook can use them first." />
  ) : (
    <View style={{ gap: 10 }}>
      {soon.length > 0 && (
        <Card style={{ gap: 10, backgroundColor: colors.warnWash, borderColor: "transparent" }}>
          <Text style={{ fontWeight: "800", color: colors.warn }}>⚡ Use soon ({soon.length})</Text>
          <Animated.View layout={layout} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {soon.map(({ p, d }) => (
              <Chip key={p.name} animated tone="warn"
                label={`${p.name} · ${d! <= 0 ? "use now" : `${d}d`}`}
                accessibilityLabel={`Edit ${p.name}, ${expiryLabel(d)}`}
                onPress={() => openEditor(p)} />
            ))}
          </Animated.View>
        </Card>
      )}
      <SectionLabel>In your pantry ({pantry.length})</SectionLabel>
      <Text style={{ color: colors.secondaryLabel, fontSize: 13 }}>Tap an item to change its expiry or amount, or remove it.</Text>
      <Animated.View layout={layout} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {rest.map(({ p, d }) => (
          <Chip key={p.name} animated tone="accent"
            label={`${p.name}${p.qty ? ` · ${p.qty}${p.unit && p.unit !== "count" ? p.unit : ""}` : ""}${d != null ? ` · ${d}d` : ""}`}
            accessibilityLabel={`Edit ${p.name}${d != null ? `, ${expiryLabel(d)}` : ""}`}
            onPress={() => openEditor(p)} />
        ))}
      </Animated.View>
    </View>
  );

  return (
    <Screen>
      <Text style={{ color: colors.secondaryLabel, fontSize: 15 }}>
        Everything Cook reads from. Perishables get an expiry date automatically.
      </Text>
      <Columns leftWidth={0.45} left={addPanel} right={listPanel} />
      {editing && <ItemEditor
        key={editing.name}
        item={editing}
        onClose={() => setEditing(null)}
        onSave={(next) => { haptics.success(); update(next.name, () => next); setEditing(null); }}
        onRemove={(p) => { haptics.tap(); remove(p.name); setEditing(null); }}
      />}
    </Screen>
  );
}

/** Edit sheet for one pantry item: expiry (the 0.7.0 roadmap item), amount, remove. */
function ItemEditor({ item, onClose, onSave, onRemove }: {
  item: PantryItem;
  onClose: () => void;
  onSave: (next: PantryItem) => void;
  onRemove: (item: PantryItem) => void;
}) {
  // Mounted fresh (keyed by name) for each item, so initial state comes straight from it.
  const initialDays = (() => { const d = daysLeft(item.expiresAt); return d == null ? null : Math.max(0, d); })();
  const [days, setDays] = useState<number | null>(initialDays);
  const [qty, setQty] = useState(item.qty != null ? String(item.qty) : "");
  const [unit, setUnit] = useState<Unit | null>(item.unit ?? null);

  const save = () => {
    const n = parseFloat(qty);
    const withQty: PantryItem = !isNaN(n) && n > 0
      ? { ...item, qty: n, unit: unit ?? item.unit ?? "count" }
      : (() => { const { qty: _q, unit: _u, ...rest } = item; return rest; })();
    // Only touch the expiry if it was changed, so an untouched item keeps its exact timestamp.
    onSave(initialDays !== days ? withExpiryDays(withQty, days) : withQty);
  };

  return (
    <BottomSheet visible onClose={onClose} title={item.name} accessibilityLabel={`Edit ${item.name}`}>
      <SectionLabel>Expires</SectionLabel>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <Stepper value={days ?? 0} min={0} max={365} label="days left" onChange={(v) => setDays(v)} />
        <Text style={{ color: days != null && days <= 2 ? colors.warn : colors.label, fontWeight: "800", fontSize: 16 }}>
          {expiryLabel(days)}
        </Text>
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {QUICK_EXPIRY.map((q) => (
          <Chip key={q.label} label={q.label} selected={days === q.days} onPress={() => setDays(q.days)} />
        ))}
      </View>

      <SectionLabel>Amount</SectionLabel>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <TextInput
          style={[inputStyle, { width: 84, paddingVertical: 8 }]}
          placeholder="qty" placeholderTextColor={colors.secondaryLabel as string}
          value={qty} onChangeText={setQty} keyboardType="decimal-pad"
          accessibilityLabel="Quantity"
        />
        {UNITS.map((u) => (
          <Chip key={u} label={u} selected={unit === u} onPress={() => setUnit(unit === u ? null : (u as Unit))} />
        ))}
      </View>

      <View style={{ gap: 10, marginTop: 8 }}>
        <PrimaryButton title="Save" onPress={save} />
        <SecondaryButton title={`Remove ${item.name}`} onPress={() => onRemove(item)} />
      </View>
    </BottomSheet>
  );
}

const inputStyle = { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.separator, borderRadius: 14, borderCurve: "continuous" as const, padding: 14, fontSize: 16, color: colors.label };
const scanBtn = { backgroundColor: colors.accentWash, paddingHorizontal: 18, justifyContent: "center" as const, borderRadius: 14, borderCurve: "continuous" as const };
