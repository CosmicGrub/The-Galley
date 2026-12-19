// Paywall shown in place of a Plus feature. Honest and skippable: says what's
// free, what Plus adds, the one-time price, and offers Restore.
import React from "react";
import { Text, View } from "react-native";
import Animated from "react-native-reanimated";
import { usePlus } from "@/components/plus-provider";
import { colors } from "@/theme/colors";
import { enterHero, enterItem } from "@/theme/motion";
import { haptics } from "@/components/haptics";
import { Card, HeroCard, LinkText, PrimaryButton, Screen, SkeletonCard } from "@/components/ui";
import { FREE_FEATURES, PLUS_FEATURES, PlusFeature } from "@/domain/plus";

export function PlusGate({ feature, children, onDismiss }: {
  feature: PlusFeature;
  children: React.ReactNode;
  /** Shows a "Not now" link (used where the gate is a modal step, e.g. post-cook). */
  onDismiss?: () => void;
}) {
  const { plus, ready } = usePlus();
  if (!ready) return <Screen><SkeletonCard lines={4} /></Screen>;
  if (plus.unlocked) return <>{children}</>;
  return <Screen><Paywall highlight={feature} onDismiss={onDismiss} /></Screen>;
}

export function Paywall({ highlight, onDismiss }: { highlight?: PlusFeature; onDismiss?: () => void }) {
  const { buy, restore, status, error, notice, price, storeAvailable, devSetUnlocked } = usePlus();
  const busy = status === "buying" || status === "restoring" || status === "loading";
  return (
    <Animated.View entering={enterHero()} style={{ gap: 14 }}>
      <HeroCard
        tone="ember"
        header={
          <>
            <Text style={{ color: "rgba(255,255,255,0.88)", fontSize: 12, fontWeight: "800", letterSpacing: 0.9, textTransform: "uppercase" }}>
              Galley Plus · one-time
            </Text>
            <Text style={{ color: colors.onAccent, fontSize: 28, fontWeight: "900", letterSpacing: -0.4 }}>
              Plan the week. Keep a cook journal.
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.9)", fontSize: 15 }}>
              Pay once, keep it forever. No subscription, no account, still fully offline.
            </Text>
          </>
        }
      >
        <View style={{ gap: 12 }}>
          {PLUS_FEATURES.map((f, i) => (
            <Animated.View key={f.title} entering={enterItem(i)} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
              <Text style={{ fontSize: 22 }}>{f.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: "800", fontSize: 16, color: f.id === highlight ? colors.accent : colors.label }}>{f.title}</Text>
                <Text style={{ color: colors.secondaryLabel, fontSize: 14, lineHeight: 20 }}>{f.body}</Text>
              </View>
            </Animated.View>
          ))}
          <PrimaryButton
            title={storeAvailable ? `Unlock Plus${price ? ` · ${price}` : ""}` : "Unlock Plus"}
            loading={status === "buying"}
            disabled={busy}
            onPress={() => { haptics.tap(); void buy(); }}
          />
          <View style={{ flexDirection: "row", justifyContent: "center", gap: 22, flexWrap: "wrap" }}>
            <LinkText title={status === "restoring" ? "Restoring…" : "Restore purchase"} muted onPress={() => void restore()} />
            {onDismiss && <LinkText title="Not now" muted onPress={onDismiss} />}
          </View>
          {notice ? <Text selectable style={{ color: colors.secondaryLabel, textAlign: "center" }}>{notice}</Text> : null}
          {error ? <Text selectable style={{ color: colors.danger, textAlign: "center" }}>{error}</Text> : null}
          {devSetUnlocked && (
            <LinkText title="Dev: unlock for testing" muted onPress={() => devSetUnlocked(true)} />
          )}
        </View>
      </HeroCard>
      <Card style={{ gap: 6 }}>
        <Text style={{ fontWeight: "800", color: colors.label }}>Always free</Text>
        <Text selectable style={{ color: colors.secondaryLabel, lineHeight: 21 }}>{FREE_FEATURES.join(" · ")}</Text>
      </Card>
    </Animated.View>
  );
}
