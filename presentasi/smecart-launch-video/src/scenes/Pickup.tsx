import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  Interactive,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { C, easeInOut, fontFamily, mix, prog, useSlowFrame } from "../theme";
import { APP_W, APP_H } from "../ui/AppScreen";
import { PhoneFrame } from "../ui/Kit";
import { LogoIcon } from "../ui/Logo";

/** Real frame when both outlets have marked the order ready. */
const READY_AT = 85;
// Status pill on the real "Pesanan saya" card, in recording CSS px.
const PILL = { x: 317, y: 254, w: 92, h: 30 };

/** Scene 5: real order tracking — "Disiapkan" turns into "Siap diambil", with a notification. */
export const Pickup: React.FC = () => {
  const f = useSlowFrame();
  const raw = useCurrentFrame();
  const enter = prog(f, 0, 30);
  const drift = prog(f, 20, 130, easeInOut);
  const ready = prog(raw, READY_AT, READY_AT + 8);
  const notif = prog(raw, READY_AT + 4, READY_AT + 22, Easing.spring({ damping: 13 }));
  const ring = prog(raw, READY_AT + 2, READY_AT + 26);

  const phoneW = 520;
  const screenScale = (phoneW * (1 - 0.07)) / APP_W;

  return (
    <AbsoluteFill style={{ backgroundColor: C.accent, fontFamily, color: "#fff" }}>
      <AbsoluteFill style={{ perspective: 2600, perspectiveOrigin: "50% 30%" }}>
        <div
          style={{
            position: "absolute",
            left: 540 - phoneW / 2,
            top: 250,
            transform: [
              `translateY(${mix(1300, 0, enter)}px)`,
              `rotateX(${mix(26, 8, enter) - drift * 4}deg)`,
              `rotateY(${mix(-18, -6, enter) + drift * 4}deg)`,
              `scale(${1 + drift * 0.03})`,
            ].join(" "),
          }}
        >
          <PhoneFrame width={phoneW} height={Math.round(APP_H * screenScale + phoneW * 0.07)}>
            <div
              style={{
                position: "relative",
                width: APP_W,
                height: APP_H,
                transformOrigin: "top left",
                scale: String(screenScale),
              }}
            >
              <Img
                src={staticFile("app/tracking-preparing.jpg")}
                style={{ position: "absolute", inset: 0, width: APP_W, height: APP_H }}
              />
              <Img
                src={staticFile("app/tracking-ready.jpg")}
                style={{ position: "absolute", inset: 0, width: APP_W, height: APP_H, opacity: ready }}
              />
              {raw >= READY_AT && ring < 1 ? (
                <div
                  style={{
                    position: "absolute",
                    left: PILL.x - PILL.w / 2 - 6,
                    top: PILL.y - PILL.h / 2 - 6,
                    width: PILL.w + 12,
                    height: PILL.h + 12,
                    borderRadius: 999,
                    border: `3px solid ${C.accent}`,
                    scale: String(mix(1, 1.5, ring)),
                    opacity: 1 - ring,
                  }}
                />
              ) : null}
            </div>
          </PhoneFrame>
        </div>
      </AbsoluteFill>

      {/* Notification drop-down */}
      <div
        style={{
          position: "absolute",
          top: 90,
          left: 70,
          right: 70,
          display: "flex",
          alignItems: "center",
          gap: 26,
          padding: 30,
          borderRadius: 44,
          backgroundColor: "rgba(255,255,255,0.97)",
          color: C.ink,
          boxShadow: "0 30px 60px rgba(15,23,42,0.25)",
          translate: `0px ${mix(-340, 0, notif)}px`,
          opacity: Math.min(notif * 2, 1),
        }}
      >
        <LogoIcon size={96} id="notif" />
        <div style={{ flex: 1 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: 26,
              fontWeight: 600,
              color: C.muted,
            }}
          >
            <span>SmeCart</span>
            <span>sekarang</span>
          </div>
          <div style={{ fontSize: 38, fontWeight: 800, marginTop: 4 }}>
            Pesananmu siap!
          </div>
          <div style={{ fontSize: 28, fontWeight: 500, color: C.muted, marginTop: 2 }}>
            Kantin Bu Sri & Koperasi · Kelas XI RPL 2
          </div>
        </div>
      </div>

      <Interactive.Div
        name="Headline"
        style={{
          position: "absolute",
          left: 90,
          right: 90,
          bottom: 130,
          fontSize: 92,
          fontWeight: 800,
          lineHeight: 1.04,
          letterSpacing: "-0.04em",
          opacity: interpolate(f, [16, 28], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(f, [16, 32], ["0px 50px", "0px 0px"], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
            easing: Easing.bezier(0.16, 1, 0.3, 1),
          }),
        }}
      >
        Ambil di tempat,
        <br />
        <span style={{ color: "#C7D2FE" }}>
          atau dianterin
          <br />
          ke kelas.
        </span>
        <div
          style={{
            marginTop: 24,
            fontSize: 44,
            fontWeight: 700,
            letterSpacing: "-0.01em",
            color: "#C7D2FE",
          }}
        >
          Bayarnya tunai, pas pesanan diterima.
        </div>
      </Interactive.Div>
    </AbsoluteFill>
  );
};
