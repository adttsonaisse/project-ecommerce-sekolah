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

/** Scene 2: brand reveal. */
export const Brand: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        backgroundColor: C.bg,
        fontFamily,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <FloatingTiles enterAt={6} />

      <Interactive.Div
        name="Logo mark"
        style={{
          scale: interpolate(frame, [0, 20], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: 10, mass: 0.9 }),
            output: "perceptual-scale",
          }),
          rotate: interpolate(frame, [0, 22], ["-24deg", "0deg"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.spring({ damping: 12 }),
          }),
          filter: "drop-shadow(0 30px 50px rgba(79,70,229,0.35))",
        }}
      >
        <LogoIcon size={300} id="brand" />
      </Interactive.Div>

      <div
        style={{
          marginTop: 56,
          display: "flex",
          overflow: "hidden",
          fontSize: 168,
          fontWeight: 800,
          letterSpacing: "-0.04em",
          lineHeight: 1.05,
          paddingBottom: 8,
        }}
      >
        <Interactive.Div
          name="Wordmark Sme"
          style={{
            color: C.ink,
            translate: interpolate(frame, [10, 26], ["0px 190px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
          }}
        >
          Sme
        </Interactive.Div>
        <Interactive.Div
          name="Wordmark Cart"
          style={{
            color: C.accent,
            translate: interpolate(frame, [15, 31], ["0px 190px", "0px 0px"], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.bezier(0.16, 1, 0.3, 1),
            }),
          }}
        >
          Cart
        </Interactive.Div>
      </div>

      <Interactive.Div
        name="Tagline"
        style={{
          marginTop: 28,
          fontSize: 60,
          fontWeight: 700,
          color: C.muted,
          textAlign: "center",
          lineHeight: 1.25,
          opacity: interpolate(frame, [32, 44], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [32, 46], ["0px 30px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Belanja di sekolah,
        <br />
        <span style={{ color: C.ink }}>tanpa antre.</span>
      </Interactive.Div>
    </AbsoluteFill>
  );
};
