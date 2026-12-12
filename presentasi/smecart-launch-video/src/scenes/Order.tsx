import React from "react";
import { Check } from "lucide-react";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { C, easeInOut, fontFamily, mix, pop, prog } from "../theme";
import { PhoneFrame } from "../ui/Kit";
import { MobileHome } from "../ui/MobileHome";

const TAP_AT = 78;

/** Scene 3: order from the classroom on your phone. */
export const Order: React.FC = () => {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const enter = prog(f, 0, 34);
  const drift = prog(f, 20, durationInFrames, easeInOut);
  const toast = prog(f, TAP_AT + 4, TAP_AT + 20, pop);
  const toastIn = prog(f, TAP_AT + 4, TAP_AT + 12);

  const phoneW = 620;
  const screenScale = (phoneW * (1 - 0.07)) / 390;

  return (
    <AbsoluteFill style={{ backgroundColor: C.bg, fontFamily }}>
      <Interactive.Div
        name="Headline"
        style={{
          position: "absolute",
          top: 150,
          left: 90,
          right: 90,
          fontSize: 124,
          fontWeight: 800,
          lineHeight: 1.02,
          letterSpacing: "-0.04em",
          color: C.ink,
          opacity: interpolate(f, [4, 16], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(f, [4, 22], ["0px 50px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Pesan
        <br />
        <span style={{ color: C.accent }}>dari kelas.</span>
      </Interactive.Div>

      {/* Camera: phone rises in tilted, then slowly straightens */}
      <AbsoluteFill style={{ perspective: 2600, perspectiveOrigin: "50% 40%" }}>
        <div
          style={{
            position: "absolute",
            left: 540 - phoneW / 2 + 40,
            top: 560,
            transformStyle: "preserve-3d",
            transform: [
              `translateY(${mix(1300, 0, enter)}px)`,
              `rotateX(${mix(34, 12, enter) - drift * 6}deg)`,
              `rotateY(${mix(-30, -14, enter) + drift * 10}deg)`,
              `rotateZ(${mix(8, 3, enter) - drift * 2}deg)`,
              `scale(${1 + drift * 0.04})`,
            ].join(" "),
          }}
        >
          <PhoneFrame width={phoneW} height={1260}>
            <div
              style={{
                width: 390,
                transformOrigin: "top left",
                scale: String(screenScale),
              }}
            >
              <MobileHome f={f - 10} tapAt={TAP_AT - 10} />
            </div>
          </PhoneFrame>
        </div>
      </AbsoluteFill>

      {/* "Added to cart" pill pops out of the screen toward the viewer */}
      <div
        style={{
          position: "absolute",
          left: 120,
          top: 1010,
          display: "flex",
          alignItems: "center",
          gap: 22,
          padding: "26px 40px 26px 26px",
          borderRadius: 999,
          backgroundColor: C.ink,
          color: "#fff",
          fontSize: 42,
          fontWeight: 700,
          boxShadow: "0 30px 60px rgba(15,23,42,0.3)",
          opacity: toastIn,
          scale: String(mix(0.4, 1, toast)),
          translate: `${mix(220, 0, toastIn)}px ${mix(80, 0, toastIn)}px`,
          rotate: `${mix(-8, -3, toast)}deg`,
        }}
      >
        <div
          style={{
            width: 64,
            height: 64,
            borderRadius: 999,
            backgroundColor: C.accent,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Check size={36} color="#fff" strokeWidth={3} />
        </div>
        Es Kopi Susu masuk keranjang
      </div>
    </AbsoluteFill>
  );
};
