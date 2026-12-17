import { useWindowDimensions } from "react-native";

// Breakpoints (dp): phones portrait → compact; large phones landscape / small
// tablets → medium; iPad / foldables open / desktop web → expanded.
export type Breakpoint = "compact" | "medium" | "expanded";

export function breakpointFor(width: number): Breakpoint {
  if (width >= 1024) return "expanded";
  if (width >= 600) return "medium";
  return "compact";
}

export const CONTENT_MAX: Record<Breakpoint, number> = { compact: 640, medium: 760, expanded: 1180 };
export const GUTTER: Record<Breakpoint, number> = { compact: 20, medium: 28, expanded: 36 };

export function useBreakpoint() {
  const { width, height, fontScale } = useWindowDimensions();
  const bp = breakpointFor(width);
  return {
    bp,
    width,
    height,
    fontScale,
    isWide: bp !== "compact",
    landscape: width > height,
    gutter: GUTTER[bp],
    maxWidth: CONTENT_MAX[bp],
  };
}
