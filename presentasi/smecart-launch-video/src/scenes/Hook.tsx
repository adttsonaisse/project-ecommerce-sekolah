import React from "react";
import { Clock } from "lucide-react";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { C, fontFamily, mix, prog } from "../theme";

/** Kinetic word: rises out of a blur. */
const Word: React.FC<{ children: string; at: number; color?: string }> = ({
  children,
  at,
  color,
}) => {
  const f = useCurrentFrame();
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

/** Scene 1: the problem. Short break, long queue. */
export const Hook: React.FC = () => {
  const frame = useCurrentFrame();
  // Break clock ticks down fast from 15:00.
  const secondsLeft = Math.max(0, 15 * 60 - Math.floor(frame * 9));
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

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
        name="Break timer"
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
        <Clock size={38} color={C.onAccentStrong} strokeWidth={2.4} />
        JAM ISTIRAHAT · {mm}:{ss}
      </Interactive.Div>

      <Interactive.Div
        name="Line 1"
        style={{
          fontSize: 112,
          fontWeight: 800,
          lineHeight: 1.05,
          letterSpacing: "-0.035em",
          color: "#FFFFFF",
        }}
      >
        <Word at={4}>Istirahat</Word>
        <Word at={9}>cuma</Word>
        <Word at={14} color={C.onAccentStrong}>
          15 menit.
        </Word>
      </Interactive.Div>

      <div style={{ position: "relative", marginTop: 40, alignSelf: "flex-start" }}>
        <Interactive.Div
          name="Line 2"
          style={{
            fontSize: 112,
            fontWeight: 800,
            lineHeight: 1.05,
            letterSpacing: "-0.035em",
            color: "#64748B",
          }}
        >
          <Word at={30}>Antre</Word>
          <Word at={35}>kantin</Word>
          <br />
          <Word at={40} color="#F87171">
            10 menit?
          </Word>
        </Interactive.Div>
        {/* Strike-through drawn across both lines */}
        <Interactive.Div
          name="Strike"
          style={{
            position: "absolute",
            left: -10,
            top: "52%",
            height: 16,
            borderRadius: 999,
            backgroundColor: "#F87171",
            transformOrigin: "left center",
            rotate: "-6deg",
            width: interpolate(frame, [56, 66], [0, 700], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.65, 0, 0.35, 1),
            }),
          }}
        />
      </div>

      <Interactive.Div
        name="Kicker"
        style={{
          marginTop: 70,
          fontSize: 52,
          fontWeight: 700,
          color: "#CBD5E1",
          opacity: interpolate(frame, [64, 74], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [64, 76], ["0px 30px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Nggak lagi.
      </Interactive.Div>
    </AbsoluteFill>
  );
};
