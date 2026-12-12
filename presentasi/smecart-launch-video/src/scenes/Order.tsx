import React from "react";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
} from "remotion";
import { ORDER_CLIP } from "../app-clips";
import { C, easeInOut, fontFamily, mix, prog, useSlowFrame } from "../theme";
import { AppScreen, APP_W } from "../ui/AppScreen";
import { PhoneFrame } from "../ui/Kit";

/** Scene 3: order from the classroom, recorded from the real app (quick-add with a note). */
export const Order: React.FC = () => {
  const f = useSlowFrame();
  const enter = prog(f, 0, 34);
  const drift = prog(f, 20, 190, easeInOut);

  const phoneW = 620;
  const screenScale = (phoneW * (1 - 0.07)) / APP_W;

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
            top: 520,
            transformStyle: "preserve-3d",
            transform: [
              `translateY(${mix(1300, 0, enter)}px)`,
              `rotateX(${mix(34, 10, enter) - drift * 6}deg)`,
              `rotateY(${mix(-30, -12, enter) + drift * 8}deg)`,
              `rotateZ(${mix(8, 2.5, enter) - drift * 2}deg)`,
              `scale(${1 + drift * 0.03})`,
            ].join(" "),
          }}
        >
          <PhoneFrame width={phoneW} height={1258}>
            <div style={{ width: APP_W, transformOrigin: "top left", scale: String(screenScale) }}>
              <AppScreen
                src={ORDER_CLIP.src}
                first={ORDER_CLIP.first}
                last={ORDER_CLIP.last}
                frames={ORDER_CLIP.frames}
                taps={ORDER_CLIP.taps}
                startAt={28}
              />
            </div>
          </PhoneFrame>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
