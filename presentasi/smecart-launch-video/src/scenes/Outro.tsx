import React from "react";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { C, fontFamily } from "../theme";
import { FloatingTiles } from "../ui/FloatingTiles";
import { LogoIcon } from "../ui/Logo";

export type OutroProps = { school: string };

/** Scene 7: logo lock-up and launch call-out. */
export const Outro: React.FC<OutroProps> = ({ school }) => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        backgroundColor: C.bg,
        fontFamily,
        alignItems: "center",
        justifyContent: "center",
        color: C.ink,
      }}
    >
      <FloatingTiles enterAt={0} drift={0.6} />

      <div style={{ display: "flex", alignItems: "center", gap: 36 }}>
        <Interactive.Div
          name="Logo mark"
          style={{
            scale: interpolate(frame, [0, 18], [0.4, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.spring({ damping: 11 }),
              output: "perceptual-scale",
            }),
            opacity: interpolate(frame, [0, 6], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          <LogoIcon size={190} id="outro" />
        </Interactive.Div>
        <Interactive.Div
          name="Wordmark"
          style={{
            fontSize: 150,
            fontWeight: 800,
            letterSpacing: "-0.04em",
            opacity: interpolate(frame, [6, 16], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
            translate: interpolate(frame, [6, 22], ["-60px 0px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
          }}
        >
          Sme<span style={{ color: C.accent }}>Cart</span>
        </Interactive.Div>
      </div>

      <Interactive.Div
        name="Tagline"
        style={{
          marginTop: 40,
          fontSize: 54,
          fontWeight: 700,
          color: C.muted,
          opacity: interpolate(frame, [16, 28], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        Pesan · Ambil · Bayar tunai
      </Interactive.Div>

      <Interactive.Div
        name="Launch label"
        style={{
          marginTop: 120,
          fontSize: 44,
          fontWeight: 700,
          letterSpacing: 4,
          color: C.muted,
          opacity: interpolate(frame, [26, 36], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        SEGERA HADIR DI
      </Interactive.Div>
      <Interactive.Div
        name="School pill"
        style={{
          marginTop: 28,
          padding: "34px 60px",
          borderRadius: 999,
          backgroundColor: C.accent,
          color: "#FFFFFF",
          fontSize: 62,
          fontWeight: 800,
          letterSpacing: "-0.02em",
          boxShadow: "0 30px 60px rgba(79,70,229,0.35)",
          scale: interpolate(frame, [30, 46], [0.5, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: 10 }),
            output: "perceptual-scale",
          }),
          opacity: interpolate(frame, [30, 36], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        {school}
      </Interactive.Div>
    </AbsoluteFill>
  );
};
