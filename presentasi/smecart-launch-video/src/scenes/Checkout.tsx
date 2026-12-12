import React from "react";
import { Banknote, ShoppingBag, Store } from "lucide-react";
import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { C, easeInOut, fontFamily, mix, pop, prog } from "../theme";
import { StatusPill } from "../ui/Kit";

const CX = 540;
const CY = 1150;

/** Scene 4: the "Place order" pill grows into the checkout, then splits into one order per outlet. */
export const Checkout: React.FC = () => {
  const f = useCurrentFrame();
  const pillIn = prog(f, 4, 22, pop);
  const press = f >= 24 && f <= 32 ? 1 - Math.sin(((f - 24) / 8) * Math.PI) * 0.07 : 1;
  const morph = prog(f, 30, 56, easeInOut);
  const content = prog(f, 48, 60);
  const split = prog(f, 76, 100, easeInOut);
  const splitPop = prog(f, 76, 102, Easing.spring({ damping: 14 }));
  const chip = prog(f, 92, 106, pop);

  const w = mix(640, 880, morph);
  const h = mix(132, 820, morph);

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

      {/* Pill → checkout card */}
      <div
        style={{
          position: "absolute",
          left: CX - w / 2,
          top: CY - h / 2,
          width: w,
          height: h,
          borderRadius: mix(66, 48, morph),
          backgroundColor: morph < 0.5 ? C.accent : C.card,
          boxShadow: `0 ${mix(20, 50, morph)}px ${mix(40, 100, morph)}px rgba(15,23,42,${mix(0.25, 0.14, morph)})`,
          overflow: "hidden",
          opacity: 1 - split,
          scale: String(mix(0.3, 1, pillIn) * press * mix(1, 0.9, split)),
        }}
      >
        {/* Colour cross-fade so the fill doesn't snap */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundColor: morph < 0.5 ? C.card : C.accent,
            opacity: morph < 0.5 ? morph * 2 : 1 - (morph - 0.5) * 2,
          }}
        />
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 20,
            color: "#fff",
            fontSize: 46,
            fontWeight: 700,
            opacity: 1 - prog(f, 30, 38),
          }}
        >
          <ShoppingBag size={46} color="#fff" strokeWidth={2.4} />
          Place order · Rp23.500
        </div>
        <CheckoutBody opacity={content} />
      </div>

      {/* Two orders, one per outlet */}
      <OrderCard
        outlet="Kantin Bu Sri"
        where="Counter kantin · Gedung A"
        items="Es Kopi Susu ×2 · Risol Mayo ×1"
        code="K7·42"
        tint={C.tints.amber}
        style={{
          opacity: split,
          translate: `0px ${mix(0, -250, splitPop)}px`,
          rotate: `${mix(0, -2.5, splitPop)}deg`,
          scale: String(mix(0.85, 1, splitPop)),
        }}
      />
      <OrderCard
        outlet="Koperasi"
        where="Counter koperasi · Lobi"
        items="Pulpen Gel Hitam ×1"
        code="KP·18"
        tint={C.tints.blue}
        style={{
          opacity: split,
          translate: `0px ${mix(0, 250, splitPop)}px`,
          rotate: `${mix(0, 2.5, splitPop)}deg`,
          scale: String(mix(0.85, 1, splitPop)),
        }}
      />

      <div
        style={{
          position: "absolute",
          left: CX,
          top: CY,
          translate: "-50% -50%",
          padding: "20px 36px",
          borderRadius: 999,
          backgroundColor: C.ink,
          color: "#fff",
          fontSize: 40,
          fontWeight: 700,
          whiteSpace: "nowrap",
          opacity: chip,
          scale: String(mix(0.4, 1, chip)),
          boxShadow: "0 20px 40px rgba(15,23,42,0.25)",
        }}
      >
        Jadi 2 pesanan
      </div>
    </AbsoluteFill>
  );
};

const Row: React.FC<{ name: string; qty: string; price: string }> = ({
  name,
  qty,
  price,
}) => (
  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      fontSize: 34,
      fontWeight: 600,
      padding: "10px 0",
    }}
  >
    <span>
      {name} <span style={{ color: C.muted }}>{qty}</span>
    </span>
    <span style={{ fontWeight: 700 }}>{price}</span>
  </div>
);

const Group: React.FC<{ name: string; tint: string; children: React.ReactNode }> = ({
  name,
  tint,
  children,
}) => (
  <div
    style={{
      backgroundColor: C.bg,
      borderRadius: 28,
      padding: "22px 28px",
    }}
  >
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16,
        fontSize: 32,
        fontWeight: 800,
        marginBottom: 6,
      }}
    >
      <div
        style={{
          width: 52,
          height: 52,
          borderRadius: 999,
          backgroundColor: tint,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Store size={28} color={C.ink} />
      </div>
      {name}
    </div>
    {children}
  </div>
);

const CheckoutBody: React.FC<{ opacity: number }> = ({ opacity }) => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      padding: 48,
      display: "flex",
      flexDirection: "column",
      gap: 22,
      opacity,
      translate: `0px ${mix(30, 0, opacity)}px`,
      color: C.ink,
    }}
  >
    <div style={{ fontSize: 52, fontWeight: 800, letterSpacing: "-0.03em" }}>
      Checkout
    </div>
    <Group name="Kantin Bu Sri" tint={C.tints.amber}>
      <Row name="Es Kopi Susu" qty="×2" price="Rp16.000" />
      <Row name="Risol Mayo" qty="×1" price="Rp3.000" />
    </Group>
    <Group name="Koperasi" tint={C.tints.blue}>
      <Row name="Pulpen Gel Hitam" qty="×1" price="Rp4.500" />
    </Group>
    <div
      style={{
        marginTop: "auto",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          fontSize: 30,
          fontWeight: 700,
          color: "#B45309",
          backgroundColor: "#FEF3C7",
          borderRadius: 999,
          padding: "14px 24px",
        }}
      >
        <Banknote size={34} color="#D97706" />
        Bayar tunai saat ambil
      </div>
      <div style={{ fontSize: 48, fontWeight: 800 }}>Rp23.500</div>
    </div>
  </div>
);

const OrderCard: React.FC<{
  outlet: string;
  where: string;
  items: string;
  code: string;
  tint: string;
  style: React.CSSProperties;
}> = ({ outlet, where, items, code, tint, style }) => (
  <div
    style={{
      position: "absolute",
      left: CX - 440,
      top: CY - 195,
      width: 880,
      height: 390,
      borderRadius: 48,
      backgroundColor: C.card,
      padding: 44,
      boxShadow: "0 40px 80px rgba(15,23,42,0.14)",
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
      ...style,
    }}
  >
    <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
      <div
        style={{
          width: 84,
          height: 84,
          borderRadius: 999,
          backgroundColor: tint,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Store size={42} color={C.ink} />
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 42, fontWeight: 800 }}>{outlet}</div>
        <div style={{ fontSize: 28, fontWeight: 500, color: C.muted }}>{where}</div>
      </div>
      <StatusPill status="Preparing" size={28} />
    </div>
    <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
      <div>
        <div
          style={{
            fontSize: 24,
            fontWeight: 700,
            letterSpacing: 2,
            color: C.muted,
          }}
        >
          PICKUP CODE
        </div>
        <div
          style={{
            fontSize: 96,
            fontWeight: 800,
            letterSpacing: 6,
            color: C.accent,
            lineHeight: 1.05,
          }}
        >
          {code}
        </div>
      </div>
      <div
        style={{
          fontSize: 26,
          fontWeight: 600,
          color: C.muted,
          textAlign: "right",
          maxWidth: 440,
          paddingBottom: 14,
        }}
      >
        {items}
      </div>
    </div>
  </div>
);
