import React from "react";
import {
  Palette,
  ShoppingBasket,
  TrendingUp,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { C, fontFamily, mix, prog } from "../theme";

const OUTLETS: { name: string; sub: string; icon: LucideIcon; tint: string; color: string }[] = [
  { name: "Kantin", sub: "Makan & minum, siap diambil", icon: UtensilsCrossed, tint: C.tints.amber, color: "#92400E" },
  { name: "Koperasi", sub: "Alat tulis, seragam, snack", icon: ShoppingBasket, tint: C.tints.blue, color: "#1D4ED8" },
  { name: "UP Jurusan", sub: "UP RPL · UP DKV · UP Tata Busana", icon: Palette, tint: C.tints.pink, color: "#BE185D" },
];

const BARS = [0.38, 0.52, 0.45, 0.66, 0.58, 0.8, 1];

/** Scene 6: every school outlet in one app, plus a glimpse of the seller dashboard. */
export const Outlets: React.FC = () => {
  const f = useCurrentFrame();
  const dash = prog(f, 40, 66);
  return (
    <AbsoluteFill style={{ backgroundColor: C.ink, fontFamily, color: "#fff" }}>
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
        Semua outlet sekolah,
        <br />
        <span style={{ color: C.onAccentStrong }}>satu aplikasi.</span>
      </Interactive.Div>

      <AbsoluteFill style={{ perspective: 2200 }}>
        {OUTLETS.map((o, i) => {
          const t = prog(f, 8 + i * 7, 30 + i * 7);
          const Icon = o.icon;
          return (
            <div
              key={o.name}
              style={{
                position: "absolute",
                left: 90,
                right: 90,
                top: 520 + i * 186,
                height: 160,
                borderRadius: 44,
                backgroundColor: C.inkSub,
                display: "flex",
                alignItems: "center",
                gap: 30,
                padding: "0 34px",
                opacity: t,
                transform: `translateX(${mix(700, 0, t)}px) rotateY(${mix(-50, 0, t)}deg) translateZ(${mix(-200, 0, t)}px)`,
                filter: `blur(${mix(10, 0, t)}px)`,
              }}
            >
              <div
                style={{
                  width: 100,
                  height: 100,
                  borderRadius: 30,
                  backgroundColor: o.tint,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon size={52} color={o.color} strokeWidth={2} />
              </div>
              <div>
                <div style={{ fontSize: 48, fontWeight: 800 }}>{o.name}</div>
                <div style={{ fontSize: 30, fontWeight: 500, color: C.inkText }}>
                  {o.sub}
                </div>
              </div>
            </div>
          );
        })}

        {/* Seller dashboard card */}
        <div
          style={{
            position: "absolute",
            left: 90,
            right: 90,
            top: 1120,
            height: 600,
            borderRadius: 48,
            backgroundColor: C.card,
            color: C.ink,
            padding: 48,
            opacity: dash,
            transformOrigin: "50% 100%",
            transform: `translateY(${mix(500, 0, dash)}px) rotateX(${mix(40, 10, dash)}deg)`,
            boxShadow: "0 50px 100px rgba(0,0,0,0.4)",
            display: "flex",
            flexDirection: "column",
          }}
        >
          <div
            style={{
              fontSize: 24,
              fontWeight: 700,
              letterSpacing: 2,
              color: C.muted,
            }}
          >
            DASHBOARD SELLER · HARI INI
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 24, marginTop: 10 }}>
            <div style={{ fontSize: 84, fontWeight: 800, letterSpacing: "-0.03em" }}>
              Rp{Math.round(mix(0, 1245, prog(f, 46, 80))).toLocaleString("id-ID")}.000
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 20px",
                borderRadius: 999,
                backgroundColor: C.accentSoft,
                color: C.accentText,
                fontSize: 30,
                fontWeight: 700,
              }}
            >
              <TrendingUp size={30} color={C.accentText} strokeWidth={2.6} />
              18%
            </div>
          </div>
          <div style={{ fontSize: 28, fontWeight: 500, color: C.muted }}>
            42 pesanan · 3 outlet
          </div>
          <div
            style={{
              flex: 1,
              display: "flex",
              alignItems: "flex-end",
              gap: 22,
              marginTop: 30,
            }}
          >
            {BARS.map((b, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  borderRadius: 18,
                  backgroundColor: i === BARS.length - 1 ? C.accent : C.accentSoft,
                  height: `${b * 100 * prog(f, 52 + i * 3, 72 + i * 3)}%`,
                }}
              />
            ))}
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
