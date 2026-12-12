import React from "react";
import { Store, Truck } from "lucide-react";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { CHECKOUT_CLIP } from "../app-clips";
import { C, easeInOut, fontFamily, mix, pop, prog, useSlowFrame } from "../theme";
import { AppScreen, APP_H, APP_W } from "../ui/AppScreen";
import { PhoneFrame } from "../ui/Kit";

// The recording runs 1.2× so the scene doesn't drag; it ends just after the final tap.
const START = 30;
const RATE = 1.2;
const TRIM_END = 296;
const at = (clipFrame: number) => START + clipFrame / RATE;
const DELIVERY_TAP = at(CHECKOUT_CLIP.taps[1].frame);
const SHEET_SHOWN = at(CHECKOUT_CLIP.taps[3].frame) + 16;

/** A callout pill that pops beside the phone at a moment in the recording. */
const Callout: React.FC<{
  showAt: number;
  top: number;
  icon: React.ReactNode;
  children: React.ReactNode;
}> = ({ showAt, top, icon, children }) => {
  const raw = useCurrentFrame();
  const t = prog(raw, showAt, showAt + 14, pop);
  const fade = prog(raw, showAt, showAt + 6);
  return (
    <div
      style={{
        position: "absolute",
        left: 50,
        top,
        width: 390,
        display: "flex",
        alignItems: "center",
        gap: 18,
        padding: "24px 28px 24px 22px",
        borderRadius: 40,
        backgroundColor: C.ink,
        color: "#fff",
        fontSize: 38,
        fontWeight: 700,
        lineHeight: 1.15,
        boxShadow: "0 30px 60px rgba(15,23,42,0.3)",
        opacity: fade,
        scale: String(mix(0.4, 1, t)),
        translate: `${mix(-80, 0, fade)}px 0px`,
        rotate: "-3deg",
        transformOrigin: "left center",
      }}
    >
      <div
        style={{
          width: 64,
          height: 64,
          flexShrink: 0,
          borderRadius: 999,
          backgroundColor: C.accent,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {icon}
      </div>
      {children}
    </div>
  );
};

/** Scene 4: real checkout — cart from 2 outlets, delivery to class, one confirm. */
export const Checkout: React.FC = () => {
  const f = useSlowFrame();
  const enter = prog(f, 0, 30);
  const drift = prog(f, 20, 200, easeInOut);

  const phoneW = 560;
  const screenScale = (phoneW * (1 - 0.07)) / APP_W;

  return (
    <AbsoluteFill style={{ backgroundColor: C.bg, fontFamily, color: C.ink }}>
      <Interactive.Div
        name="Headline"
        style={{
          position: "absolute",
          top: 150,
          left: 90,
          right: 90,
          fontSize: 104,
          fontWeight: 800,
          lineHeight: 1.04,
          letterSpacing: "-0.04em",
          opacity: interpolate(f, [0, 12], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(f, [0, 18], ["0px 50px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Satu checkout,
        <br />
        <span style={{ color: C.accent }}>langsung ke tiap outlet.</span>
      </Interactive.Div>

      <AbsoluteFill style={{ perspective: 2600, perspectiveOrigin: "50% 40%" }}>
        <div
          style={{
            position: "absolute",
            left: 1080 - phoneW - 40,
            top: 560,
            transformStyle: "preserve-3d",
            transform: [
              `translateY(${mix(1300, 0, enter)}px)`,
              `rotateX(${mix(30, 10, enter) - drift * 5}deg)`,
              `rotateY(${mix(28, 12, enter) - drift * 8}deg)`,
              `rotateZ(${mix(-7, -2.5, enter) + drift * 2}deg)`,
              `scale(${1 + drift * 0.03})`,
            ].join(" "),
          }}
        >
          <PhoneFrame width={phoneW} height={Math.round(APP_H * screenScale + phoneW * 0.07)}>
            <div style={{ width: APP_W, transformOrigin: "top left", scale: String(screenScale) }}>
              <AppScreen
                src={CHECKOUT_CLIP.src}
                first={CHECKOUT_CLIP.first}
                last={CHECKOUT_CLIP.last}
                frames={CHECKOUT_CLIP.frames}
                taps={CHECKOUT_CLIP.taps}
                startAt={START}
                rate={RATE}
                trimEnd={TRIM_END}
              />
            </div>
          </PhoneFrame>
        </div>
      </AbsoluteFill>

      <Callout
        showAt={DELIVERY_TAP + 6}
        top={980}
        icon={<Truck size={36} color="#fff" strokeWidth={2.4} />}
      >
        Bisa dianterin ke kelas
      </Callout>
      <Callout
        showAt={SHEET_SHOWN}
        top={1240}
        icon={<Store size={36} color="#fff" strokeWidth={2.4} />}
      >
        Langsung ke 2 outlet
      </Callout>
    </AbsoluteFill>
  );
};
