import React from "react";
import { Check } from "lucide-react";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
} from "remotion";
import { C, fontFamily, mix, pop, prog, useSlowFrame } from "../theme";
import { StatusPill, type Status } from "../ui/Kit";
import { LogoIcon } from "../ui/Logo";

const CODE = "K7·42";
const GLYPHS = "ABCDEFGHJKMNPQRSTUVWXYZ0123456789";
const READY_AT = 58;
const COLLECTED_AT = 92;

/** Scene 5: pickup code, order goes Preparing → Ready → Collected. */
export const Pickup: React.FC = () => {
  const f = useSlowFrame();
  const status: Status =
    f >= COLLECTED_AT ? "Collected" : f >= READY_AT ? "Ready" : "Preparing";
  const notif = prog(f, READY_AT, READY_AT + 16, Easing.spring({ damping: 13 }));
  const notifOut = prog(f, COLLECTED_AT + 4, COLLECTED_AT + 16);
  // Progress across the 4 steps (0 = Placed … 3 = Collected)
  const progress =
    1 +
    prog(f, READY_AT - 10, READY_AT) +
    prog(f, COLLECTED_AT - 10, COLLECTED_AT);

  return (
    <AbsoluteFill style={{ backgroundColor: C.accent, fontFamily, color: "#fff" }}>
      {/* Notification drop-down */}
      <div
        style={{
          position: "absolute",
          top: 110,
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
          translate: `0px ${mix(-340, 0, notif) - notifOut * 340}px`,
          opacity: Math.min(notif * 2, 1) * (1 - notifOut),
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
            Pesananmu siap diambil!
          </div>
          <div style={{ fontSize: 28, fontWeight: 500, color: C.muted, marginTop: 2 }}>
            Counter Kantin Bu Sri · kode K7·42
          </div>
        </div>
      </div>

      {/* Pickup code */}
      <div
        style={{
          position: "absolute",
          top: 520,
          left: 0,
          right: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
        }}
      >
        <Interactive.Div
          name="Eyebrow"
          style={{
            fontSize: 38,
            fontWeight: 700,
            letterSpacing: 6,
            color: "#C7D2FE",
            opacity: interpolate(f, [0, 10], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          PICKUP CODE
        </Interactive.Div>
        <div
          style={{
            display: "flex",
            fontSize: 250,
            fontWeight: 800,
            letterSpacing: 10,
            lineHeight: 1.1,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {CODE.split("").map((ch, i) => {
            const land = 8 + i * 5;
            const settled = f >= land;
            const t = prog(f, land, land + 10, pop);
            const shown =
              ch === "·" || settled
                ? ch
                : GLYPHS[(Math.floor(f * 1.7) + i * 11) % GLYPHS.length];
            return (
              <span
                key={i}
                style={{
                  display: "inline-block",
                  minWidth: ch === "·" ? 70 : 150,
                  textAlign: "center",
                  opacity: ch === "·" ? prog(f, land, land + 6) : prog(f, i * 2, i * 2 + 6),
                  translate: `0px ${settled ? mix(-40, 0, t) : 0}px`,
                  filter: settled ? "none" : "blur(4px)",
                }}
              >
                {shown}
              </span>
            );
          })}
        </div>
      </div>

      {/* Progress card */}
      <div
        style={{
          position: "absolute",
          top: 930,
          left: 90,
          right: 90,
          padding: "44px 48px",
          borderRadius: 48,
          backgroundColor: C.card,
          color: C.ink,
          opacity: prog(f, 16, 28),
          translate: `0px ${mix(80, 0, prog(f, 16, 32))}px`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 44,
          }}
        >
          <div style={{ fontSize: 38, fontWeight: 800 }}>Kantin Bu Sri</div>
          <div
            style={{
              scale: String(
                f >= COLLECTED_AT
                  ? mix(1.25, 1, prog(f, COLLECTED_AT, COLLECTED_AT + 10, pop))
                  : f >= READY_AT
                    ? mix(1.25, 1, prog(f, READY_AT, READY_AT + 10, pop))
                    : 1,
              ),
            }}
          >
            <StatusPill status={status} size={30} />
          </div>
        </div>
        <div style={{ position: "relative", height: 56 }}>
          <div
            style={{
              position: "absolute",
              left: 28,
              right: 28,
              top: 24,
              height: 8,
              borderRadius: 999,
              backgroundColor: C.line,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 28,
              top: 24,
              height: 8,
              borderRadius: 999,
              backgroundColor: C.accent,
              width: `calc((100% - 56px) * ${progress / 3})`,
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              justifyContent: "space-between",
            }}
          >
            {[0, 1, 2, 3].map((i) => {
              const done = progress >= i - 0.02;
              return (
                <div
                  key={i}
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 999,
                    backgroundColor: done ? C.accent : C.card,
                    border: `6px solid ${done ? C.accent : C.line}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {done ? <Check size={28} color="#fff" strokeWidth={3.5} /> : null}
                </div>
              );
            })}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 18,
            fontSize: 26,
            fontWeight: 700,
          }}
        >
          {["Placed", "Preparing", "Ready", "Collected"].map((s, i) => (
            <span
              key={s}
              style={{
                color: progress >= i - 0.02 ? C.ink : C.muted,
                width: 150,
                textAlign: i === 0 ? "left" : i === 3 ? "right" : "center",
                marginLeft: i === 1 || i === 2 ? -40 : 0,
                marginRight: i === 1 || i === 2 ? -40 : 0,
              }}
            >
              {s}
            </span>
          ))}
        </div>
      </div>

      <Interactive.Div
        name="Headline"
        style={{
          position: "absolute",
          left: 90,
          right: 90,
          bottom: 150,
          fontSize: 100,
          fontWeight: 800,
          lineHeight: 1.04,
          letterSpacing: "-0.04em",
          opacity: interpolate(f, [24, 36], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(f, [24, 40], ["0px 50px", "0px 0px"], {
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
            marginTop: 28,
            fontSize: 48,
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
