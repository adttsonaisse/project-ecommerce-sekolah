import React from "react";
import { Bell } from "lucide-react";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
} from "remotion";
import { C, fontFamily, mix, prog, useSlowFrame } from "../theme";

/** Kinetic word: rises out of a blur. */
const Word: React.FC<{ children: string; at: number; color?: string }> = ({
  children,
  at,
  color,
}) => {
  const f = useSlowFrame();
  const t = prog(f, at, at + 14);
  return (
    <span
      style={{
        display: "inline-block",
        marginRight: "0.24em",
        opacity: t,
        translate: `0px ${mix(60, 0, t)}px`,
        filter: `blur(${mix(14, 0, t)}px)`,
        color,
      }}
    >
      {children}
    </span>
  );
};

/** Scene 1: the problem. Break time is long enough; leaving class and queueing is the hassle. */
export const Hook: React.FC = () => {
  const frame = useSlowFrame();
  // School bell rings: a damped wiggle right after the pill appears.
  const ring = Math.sin(frame * 1.6) * 18 * Math.max(0, 1 - frame / 34);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: C.ink,
        fontFamily,
        padding: "0 90px",
        justifyContent: "center",
      }}
    >
      <Interactive.Div
        name="Break bell"
        style={{
          alignSelf: "flex-start",
          display: "flex",
          alignItems: "center",
          gap: 16,
          padding: "18px 30px",
          borderRadius: 999,
          backgroundColor: "#FFFFFF1A",
          color: "#CBD5E1",
          fontSize: 34,
          fontWeight: 700,
          letterSpacing: 2,
          marginBottom: 56,
          opacity: interpolate(frame, [0, 10], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          scale: interpolate(frame, [0, 14], [0.7, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: 12 }),
            output: "perceptual-scale",
          }),
        }}
      >
        <div style={{ display: "flex", rotate: `${ring}deg`, transformOrigin: "50% 10%" }}>
          <Bell size={38} color={C.onAccentStrong} strokeWidth={2.4} />
        </div>
        BEL ISTIRAHAT
      </Interactive.Div>

      <Interactive.Div
        name="Line 1"
        style={{
          fontSize: 104,
          fontWeight: 800,
          lineHeight: 1.05,
          letterSpacing: "-0.035em",
          color: "#FFFFFF",
        }}
      >
        <Word at={4}>Istirahatnya</Word>
        <Word at={9}>sih</Word>
        <Word at={14} color={C.onAccentStrong}>
          lama.
        </Word>
      </Interactive.Div>

      <Interactive.Div
        name="Questions"
        style={{
          marginTop: 44,
          fontSize: 88,
          fontWeight: 800,
          lineHeight: 1.08,
          letterSpacing: "-0.035em",
          color: "#94A3B8",
        }}
      >
        <Word at={26}>Mager</Word>
        <Word at={29}>keluar</Word>
        <Word at={32}>kelas?</Word>
        <br />
        <Word at={38}>Mager</Word>
        <Word at={41}>antre?</Word>
        <br />
        <Word at={48} color="#F87171">
          Pengen
        </Word>
        <Word at={51} color="#F87171">
          dianterin
        </Word>
        <br />
        <Word at={54} color="#F87171">
          ke
        </Word>
        <Word at={57} color="#F87171">
          kelas?
        </Word>
      </Interactive.Div>

      <Interactive.Div
        name="Kicker"
        style={{
          marginTop: 64,
          fontSize: 52,
          fontWeight: 700,
          color: "#CBD5E1",
          opacity: interpolate(frame, [68, 78], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [68, 80], ["0px 30px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Santai, ada caranya.
      </Interactive.Div>
    </AbsoluteFill>
  );
};
