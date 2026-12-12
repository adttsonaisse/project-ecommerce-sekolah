import { loadFont } from "@remotion/google-fonts/PlusJakartaSans";
import { Easing, interpolate, useCurrentFrame } from "remotion";

export const { fontFamily } = loadFont("normal", {
  weights: ["500", "600", "700", "800"],
  subsets: ["latin"],
});

// SmeCart tokens (DESIGN.md §2)
export const C = {
  bg: "#EEF0F3",
  card: "#FFFFFF",
  ink: "#0F172A",
  muted: "#64748B",
  line: "#E2E8F0",
  accent: "#4F46E5",
  accentSoft: "#E0E7FF",
  accentText: "#4338CA",
  onAccent: "#C7D2FE",
  onAccentStrong: "#A5B4FC",
  inkSub: "#1E293B",
  inkText: "#94A3B8",
  tints: {
    amber: "#FDE68A",
    indigo: "#E0E7FF",
    pink: "#FBCFE8",
    blue: "#DBEAFE",
    cream: "#FEF3C7",
    slate: "#F1F5F9",
  },
} as const;

export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);
export const pop = Easing.spring({ damping: 11, mass: 0.8 });

/** Clamped 0→1 progress between two frames, with an easing curve. */
export const prog = (
  frame: number,
  from: number,
  to: number,
  easing: (t: number) => number = easeOut,
) =>
  interpolate(frame, [from, to], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing,
  });

/** Linear mix between a and b by t. */
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Scene pacing. Every scene reads time through this slowed clock, so all
 * entrance/exit timings written in the scenes play SLOW× slower than written.
 * Raise it for a calmer video, lower it for a snappier one (then retune the
 * scene durations and SFX frames in SmeCartLaunch.tsx).
 */
export const SLOW = 1.35;
export const useSlowFrame = () => useCurrentFrame() / SLOW;
