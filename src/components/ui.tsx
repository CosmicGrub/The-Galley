import React, { useEffect } from "react";
import {
  Text, Pressable, View, ViewStyle, ScrollView, ActivityIndicator, StyleProp, PressableProps, Modal,
  KeyboardAvoidingView,
} from "react-native";
import Animated, {
  useSharedValue, useAnimatedStyle, withSpring, withRepeat, withTiming, useReducedMotion,
  Easing, ReduceMotion,
} from "react-native-reanimated";
import { colors, gradients, shadows } from "@/theme/colors";
import { SPRING, enterChip, exitChip } from "@/theme/motion";
import { useBreakpoint } from "@/theme/layout";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useStorageFailed } from "@/components/use-persisted";
import { haptics } from "@/components/haptics";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// ---------------------------------------------------------------------------
// PressableScale — the base of every tappable surface. Spring-scales on press
// on the UI thread (smooth at 120 Hz), honours Reduce Motion.
// ---------------------------------------------------------------------------
type PressableScaleProps = Omit<PressableProps, "style"> & {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
};

export function PressableScale({ style, scaleTo = 0.96, onPressIn, onPressOut, disabled, children, ...rest }: PressableScaleProps) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      {...rest}
      disabled={disabled}
      onPressIn={(e) => { scale.value = withSpring(scaleTo, SPRING.press); onPressIn?.(e); }}
      onPressOut={(e) => { scale.value = withSpring(1, SPRING.settle); onPressOut?.(e); }}
      style={[style, animated]}
    >
      {children}
    </AnimatedPressable>
  );
}

// ---------------------------------------------------------------------------
// Chip. Pass `onPress` to make it interactive; without it, it is a plain View.
// (Before 0.6.0 the Chip always rendered its own Pressable, which swallowed
// taps whenever a screen wrapped it in another Pressable — filters, Shield
// toggles, unit pickers and Tare's Add all silently did nothing.)
// ---------------------------------------------------------------------------
export type ChipTone = "default" | "accent" | "warn" | "good" | "danger" | "soft";

const CHIP_TONES: Record<ChipTone, { bg: string | object; fg: string | object; border: string | object }> = {
  default: { bg: colors.card, fg: colors.label, border: colors.separator },
  soft: { bg: colors.accentWash, fg: colors.accent, border: "transparent" },
  accent: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
  warn: { bg: colors.warn, fg: colors.onAccent, border: colors.warn },
  good: { bg: colors.good, fg: colors.onAccent, border: colors.good },
  danger: { bg: colors.danger, fg: colors.onAccent, border: colors.danger },
};

export function Chip({ label, onPress, onLongPress, tone = "default", selected, animated, accessibilityLabel }: {
  label: string;
  onPress?: () => void;
  onLongPress?: () => void;
  tone?: ChipTone;
  selected?: boolean;
  /** Animate in/out when the chip mounts/unmounts (lists of pantry items etc). */
  animated?: boolean;
  accessibilityLabel?: string;
}) {
  const t = CHIP_TONES[selected ? "accent" : tone];
  const style: ViewStyle = {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: t.border as string,
    backgroundColor: t.bg as string,
    boxShadow: selected ? shadows.glow : undefined,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  };
  const text = <Text style={{ color: t.fg as string, fontSize: 14, fontWeight: "600" }}>{label}</Text>;
  const motion = animated ? { entering: enterChip, exiting: exitChip } : {};

  if (!onPress && !onLongPress) {
    return <Animated.View {...motion} style={style}>{text}</Animated.View>;
  }
  return (
    <Animated.View {...motion}>
      <PressableScale
        onPress={() => { haptics.select(); onPress?.(); }}
        onLongPress={onLongPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label}
        accessibilityState={selected !== undefined ? { selected } : undefined}
        hitSlop={4}
        style={style}
      >
        {text}
      </PressableScale>
    </Animated.View>
  );
}

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------
export function PrimaryButton({ title, onPress, disabled, loading, tone = "ember" }: {
  title: string; onPress?: () => void; disabled?: boolean; loading?: boolean; tone?: "ember" | "herb";
}) {
  const off = disabled || loading;
  return (
    <PressableScale
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      style={{
        experimental_backgroundImage: tone === "herb" ? gradients.herb : gradients.ember,
        backgroundColor: tone === "herb" ? colors.good : colors.accent,
        paddingVertical: 15,
        paddingHorizontal: 18,
        borderRadius: 16,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
        minHeight: 52,
        opacity: off ? 0.45 : 1,
        boxShadow: off ? undefined : shadows.glow,
      }}
    >
      {loading
        ? <ActivityIndicator color={colors.onAccent} />
        : <Text style={{ color: colors.onAccent, fontWeight: "800", fontSize: 16, letterSpacing: 0.2 }}>{title}</Text>}
    </PressableScale>
  );
}

export function SecondaryButton({ title, onPress, disabled }: { title: string; onPress?: () => void; disabled?: boolean }) {
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={{
        paddingVertical: 15, paddingHorizontal: 18, borderRadius: 16, borderCurve: "continuous",
        borderWidth: 1, borderColor: colors.separator, backgroundColor: colors.card,
        alignItems: "center", justifyContent: "center", minHeight: 52, opacity: disabled ? 0.45 : 1,
      }}
    >
      <Text style={{ color: colors.label, fontWeight: "700", fontSize: 16 }}>{title}</Text>
    </PressableScale>
  );
}

/** Inline accent link ("History →"). */
export function LinkText({ title, onPress, muted, accessibilityLabel }: {
  title: string; onPress?: () => void; muted?: boolean; accessibilityLabel?: string;
}) {
  return (
    <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} hitSlop={8} style={{ paddingVertical: 6 }}>
      <Text style={{ color: muted ? colors.secondaryLabel : colors.accent, fontWeight: "700", fontSize: 15 }}>{title}</Text>
    </PressableScale>
  );
}

// ---------------------------------------------------------------------------
// Surfaces
// ---------------------------------------------------------------------------
export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View
      style={[
        {
          backgroundColor: colors.card,
          borderRadius: 20,
          borderCurve: "continuous",
          padding: 18,
          borderWidth: 1,
          borderColor: colors.separator,
          boxShadow: shadows.soft,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

/** Gradient-banded card for the one thing that matters on a screen. */
export function HeroCard({ header, children, tone = "ember" }: {
  header: React.ReactNode; children?: React.ReactNode; tone?: "ember" | "sunrise" | "herb";
}) {
  return (
    <View style={{
      backgroundColor: colors.card, borderRadius: 24, borderCurve: "continuous", overflow: "hidden",
      borderWidth: 1, borderColor: colors.separator, boxShadow: shadows.lifted,
    }}>
      <View style={{
        experimental_backgroundImage: `${gradients.sheen}, ${gradients[tone]}`,
        backgroundColor: tone === "herb" ? colors.good : colors.accent,
        padding: 20, gap: 10,
      }}>
        {header}
      </View>
      {children ? <View style={{ padding: 20 }}>{children}</View> : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------
/**
 * Root scroll container for a tab screen: native safe-area insets, centred
 * readable column with a max width per breakpoint (phones → tablets → desktop
 * web), and taps that land while the keyboard is up (previously the first tap
 * on "Add" only dismissed the keyboard).
 */
export function Screen({ children, gap = 14 }: { children: React.ReactNode; gap?: number }) {
  const { gutter, maxWidth } = useBreakpoint();
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 72, alignItems: "center" }}
    >
      <View style={{ width: "100%", maxWidth, gap }}>
        <StorageNotice />
        {children}
      </View>
    </ScrollView>
  );
}

/** Shown on every screen if saved data couldn't be read: nothing is overwritten, but nothing is kept either. */
function StorageNotice() {
  if (!useStorageFailed()) return null;
  return (
    <Card style={{ backgroundColor: colors.warnWash, borderColor: "transparent" }}>
      <Text selectable accessibilityRole="alert" style={{ color: colors.warn, fontWeight: "700", fontSize: 15, lineHeight: 21 }}>
        Galley couldn't read some of your saved data. Nothing was deleted, but changes to it won't be kept. Close and reopen the app.
      </Text>
    </Card>
  );
}

/** Two columns on medium/expanded widths, stacked on phones. */
export function Columns({ left, right, leftWidth = 0.42, gap = 20 }: {
  left: React.ReactNode; right: React.ReactNode; leftWidth?: number; gap?: number;
}) {
  const { isWide } = useBreakpoint();
  if (!isWide) return <View style={{ gap: 14 }}>{left}{right}</View>;
  return (
    <View style={{ flexDirection: "row", gap, alignItems: "flex-start" }}>
      <View style={{ flex: leftWidth, gap: 14 }}>{left}</View>
      <View style={{ flex: 1 - leftWidth, gap: 14 }}>{right}</View>
    </View>
  );
}

/** Responsive grid: 1 column on phones, 2 on medium, 3 on expanded. */
export function Grid({ children, gap = 14, max = 3 }: { children: React.ReactNode; gap?: number; max?: number }) {
  const { bp } = useBreakpoint();
  const cols = Math.min(max, bp === "expanded" ? 3 : bp === "medium" ? 2 : 1);
  const items = React.Children.toArray(children);
  if (cols === 1) return <View style={{ gap }}>{items}</View>;
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
      {items.map((c, i) => (
        <View key={i} style={{ width: `${100 / cols - 2}%`, flexGrow: 1 }}>{c}</View>
      ))}
    </View>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <Text style={{
      marginTop: 10, fontSize: 13, fontWeight: "800", color: colors.secondaryLabel,
      textTransform: "uppercase", letterSpacing: 0.7,
    }}>
      {children}
    </Text>
  );
}

/** Segmented control (pill track + sliding thumb). */
export function Segmented<T extends string | number>({ options, value, onChange, accessibilityLabel }: {
  options: { label: string; value: T }[]; value: T; onChange: (v: T) => void; accessibilityLabel?: string;
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const x = useSharedValue(index);
  const [w, setW] = React.useState(0);
  useEffect(() => { x.value = withSpring(index, SPRING.settle); }, [index, x]);
  const seg = w / options.length;
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * seg }] }));
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={(e) => setW(e.nativeEvent.layout.width - 8)}
      style={{
        flexDirection: "row", backgroundColor: colors.card, borderRadius: 14, borderCurve: "continuous",
        padding: 4, borderWidth: 1, borderColor: colors.separator,
      }}
    >
      {w > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[{
            position: "absolute", top: 4, bottom: 4, left: 4, width: seg, borderRadius: 10, borderCurve: "continuous",
            backgroundColor: colors.accent, experimental_backgroundImage: gradients.ember, boxShadow: shadows.glow,
          }, thumb]}
        />
      )}
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => { haptics.select(); onChange(o.value); }}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            style={{ flex: 1, paddingVertical: 9, alignItems: "center" }}
          >
            <Text style={{ fontWeight: "700", fontSize: 14, color: active ? colors.onAccent : colors.label, fontVariant: ["tabular-nums"] }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Stepper({ value, min, max, onChange, label = "servings" }: {
  value: number; min: number; max: number; onChange: (v: number) => void; label?: string;
}) {
  return (
    <View
      style={{
        flexDirection: "row", alignItems: "center", gap: 4, borderRadius: 999,
        paddingHorizontal: 4, paddingVertical: 4, backgroundColor: colors.accentWash,
      }}
    >
      <PressableScale onPress={() => { haptics.select(); onChange(Math.max(min, value - 1)); }} hitSlop={8}
        disabled={value <= min} accessibilityRole="button" accessibilityLabel={`Decrease ${label}, now ${value}`} style={stepBtn}>
        <Text style={{ fontSize: 18, color: colors.accent, fontWeight: "800" }}>−</Text>
      </PressableScale>
      <Text style={{ fontSize: 16, fontWeight: "800", color: colors.label, fontVariant: ["tabular-nums"], minWidth: 24, textAlign: "center" }}>{value}</Text>
      <PressableScale onPress={() => { haptics.select(); onChange(Math.min(max, value + 1)); }} hitSlop={8}
        disabled={value >= max} accessibilityRole="button" accessibilityLabel={`Increase ${label}, now ${value}`} style={stepBtn}>
        <Text style={{ fontSize: 18, color: colors.accent, fontWeight: "800" }}>+</Text>
      </PressableScale>
    </View>
  );
}
const stepBtn: ViewStyle = { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.card };

// ---------------------------------------------------------------------------
// Feedback states
// ---------------------------------------------------------------------------
/** Pulsing placeholder block. Static when Reduce Motion is on. */
export function Skeleton({ height = 16, width = "100%", radius = 10 }: { height?: number; width?: number | `${number}%`; radius?: number }) {
  const reduced = useReducedMotion();
  const o = useSharedValue(0.55);
  useEffect(() => {
    if (reduced) return;
    o.value = withRepeat(withTiming(1, { duration: 750, easing: Easing.inOut(Easing.quad), reduceMotion: ReduceMotion.System }), -1, true);
  }, [reduced, o]);
  const s = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ height, width, borderRadius: radius, backgroundColor: colors.separator }, s]} />;
}

export function SkeletonCard({ lines = 4 }: { lines?: number }) {
  return (
    <Card style={{ gap: 12 }}>
      <Skeleton height={26} width="70%" />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <Skeleton height={30} width={72} radius={999} />
        <Skeleton height={30} width={88} radius={999} />
        <Skeleton height={30} width={64} radius={999} />
      </View>
      {Array.from({ length: lines }, (_, i) => <Skeleton key={i} width={`${90 - i * 9}%`} />)}
    </Card>
  );
}

export function EmptyState({ emoji, title, body, action }: {
  emoji: string; title: string; body: string; action?: React.ReactNode;
}) {
  return (
    <Card style={{ alignItems: "center", paddingVertical: 32, gap: 8 }}>
      <View style={{
        width: 64, height: 64, borderRadius: 32, alignItems: "center", justifyContent: "center",
        backgroundColor: colors.accentWash,
      }}>
        <Text style={{ fontSize: 30 }}>{emoji}</Text>
      </View>
      <Text style={{ fontSize: 18, fontWeight: "800", color: colors.label, textAlign: "center" }}>{title}</Text>
      <Text selectable style={{ fontSize: 15, lineHeight: 22, color: colors.secondaryLabel, textAlign: "center", maxWidth: 420 }}>{body}</Text>
      {action ? <View style={{ marginTop: 8, alignSelf: "stretch" }}>{action}</View> : null}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// BottomSheet — a modal card that slides up from the bottom. On wide screens it
// is centred with a max width instead of spanning a tablet edge to edge.
// Height is capped to the safe area and the body scrolls, so it still works on
// a landscape phone or with the keyboard up. Backdrop tap and Android back close it.
// ---------------------------------------------------------------------------
export function BottomSheet({ visible, onClose, title, children, accessibilityLabel }: {
  visible: boolean; onClose: () => void; title?: string; children: React.ReactNode; accessibilityLabel?: string;
}) {
  const { isWide, height } = useBreakpoint();
  const insets = useSafeAreaInsets();
  const maxHeight = Math.max(240, height - insets.top - insets.bottom - (isWide ? 48 : 16));
  return (
    <Modal visible={visible} supportedOrientations={["portrait", "landscape"]} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={process.env.EXPO_OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, justifyContent: isWide ? "center" : "flex-end", alignItems: "center" }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={onClose}
          style={{ position: "absolute", inset: 0, backgroundColor: "rgba(0,0,0,0.4)" }}
        />
        <View
          accessibilityViewIsModal
          accessibilityLabel={accessibilityLabel ?? title}
          style={{
            width: "100%", maxWidth: isWide ? 520 : undefined, backgroundColor: colors.card,
            borderTopLeftRadius: 24, borderTopRightRadius: 24,
            borderBottomLeftRadius: isWide ? 24 : 0, borderBottomRightRadius: isWide ? 24 : 0,
            borderCurve: "continuous", paddingTop: 12, maxHeight, overflow: "hidden",
            marginTop: insets.top, boxShadow: shadows.lifted,
          }}
        >
          {!isWide && <View style={{ alignSelf: "center", width: 40, height: 5, borderRadius: 3, backgroundColor: colors.separator }} />}
          <ScrollView
            style={{ flexShrink: 1 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{
              padding: 20, paddingTop: 8, gap: 12,
              paddingBottom: (isWide ? 24 : 20) + (isWide ? 0 : insets.bottom),
              paddingLeft: 20 + insets.left, paddingRight: 20 + insets.right,
            }}
          >
            {title ? <Text selectable style={{ fontSize: 22, fontWeight: "900", color: colors.label, textTransform: "capitalize" }}>{title}</Text> : null}
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
