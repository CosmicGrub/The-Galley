import {
  FadeIn, FadeInDown, FadeOut, LinearTransition, ZoomIn, ZoomOut, ReduceMotion,
} from "react-native-reanimated";

// One motion vocabulary for the whole app. Everything runs on the UI thread
// (Reanimated worklets), so it tracks the display's native refresh rate —
// 120 Hz on ProMotion iPhones / high-refresh Android panels — and never waits
// on the JS thread. Every preset honours the OS "Reduce Motion" setting.

export const SPRING = {
  // Snappy press feedback.
  press: { damping: 18, stiffness: 420, mass: 0.6, reduceMotion: ReduceMotion.System },
  // Default UI settle — quick, with a hint of overshoot.
  settle: { damping: 16, stiffness: 220, mass: 0.9, reduceMotion: ReduceMotion.System },
  // Hero reveals (the Cook card).
  hero: { damping: 14, stiffness: 160, mass: 1, reduceMotion: ReduceMotion.System },
} as const;

export const STAGGER_MS = 38;

/** Staggered list entrance; cap the delay so long lists don't drag. */
export const enterItem = (i = 0) =>
  FadeInDown.springify().damping(18).stiffness(200).delay(Math.min(i, 10) * STAGGER_MS)
    .reduceMotion(ReduceMotion.System);

export const enterHero = () =>
  ZoomIn.springify().damping(14).stiffness(160).withInitialValues({ transform: [{ scale: 0.94 }] })
    .reduceMotion(ReduceMotion.System);

export const enterChip = ZoomIn.springify().damping(16).stiffness(320).reduceMotion(ReduceMotion.System);
export const exitChip = ZoomOut.duration(160).reduceMotion(ReduceMotion.System);
export const fadeIn = FadeIn.duration(220).reduceMotion(ReduceMotion.System);
export const fadeOut = FadeOut.duration(160).reduceMotion(ReduceMotion.System);
export const layout = LinearTransition.springify().damping(20).stiffness(240).reduceMotion(ReduceMotion.System);
