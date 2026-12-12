import React from "react";
import {
  Coffee,
  PenLine,
  Sandwich,
  Shirt,
  type LucideIcon,
} from "lucide-react";
import { C, fontFamily } from "../theme";

export type Product = {
  name: string;
  outlet: string;
  price: string;
  icon: LucideIcon;
  tint: string;
  iconColor: string;
};

export const PRODUCTS: Product[] = [
  {
    name: "Es Kopi Susu",
    outlet: "Kantin Bu Sri",
    price: "Rp8.000",
    icon: Coffee,
    tint: C.tints.amber,
    iconColor: "#92400E",
  },
  {
    name: "Risol Mayo",
    outlet: "Kantin Bu Sri",
    price: "Rp3.000",
    icon: Sandwich,
    tint: C.tints.cream,
    iconColor: "#B45309",
  },
  {
    name: "Pulpen Gel Hitam",
    outlet: "Koperasi",
    price: "Rp4.500",
    icon: PenLine,
    tint: C.tints.blue,
    iconColor: "#1D4ED8",
  },
  {
    name: "Kaos RPL",
    outlet: "UP RPL",
    price: "Rp85.000",
    icon: Shirt,
    tint: C.tints.pink,
    iconColor: "#BE185D",
  },
];

/** Product "photo": tinted tile with a large Lucide glyph (no stock photos). */
export const ProductArt: React.FC<{
  product: Product;
  height: number;
  radius: number;
}> = ({ product, height, radius }) => {
  const Icon = product.icon;
  return (
    <div
      style={{
        height,
        borderRadius: radius,
        backgroundColor: product.tint,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <Icon size={height * 0.46} color={product.iconColor} strokeWidth={1.75} />
    </div>
  );
};

export type Status = "Preparing" | "Ready" | "Collected";

export const StatusPill: React.FC<{
  status: Status;
  size?: number;
  onAccent?: boolean;
}> = ({ status, size = 12, onAccent = false }) => {
  const s = {
    Preparing: { bg: C.accentSoft, fg: C.accentText },
    Ready: onAccent
      ? { bg: "#FFFFFF", fg: C.accent }
      : { bg: C.accent, fg: "#FFFFFF" },
    Collected: { bg: "#F1F5F9", fg: "#334155" },
  }[status];
  return (
    <div
      style={{
        fontFamily,
        fontSize: size,
        fontWeight: 700,
        color: s.fg,
        backgroundColor: s.bg,
        borderRadius: 999,
        padding: `${size * 0.4}px ${size * 0.9}px`,
        whiteSpace: "nowrap",
      }}
    >
      {status}
    </div>
  );
};

/** Phone shell: ink bezel, rounded screen, dynamic-island notch. */
export const PhoneFrame: React.FC<{
  width: number;
  height: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ width, height, children, style }) => {
  const bezel = width * 0.035;
  return (
    <div
      style={{
        width,
        height,
        borderRadius: width * 0.15,
        backgroundColor: C.ink,
        padding: bezel,
        boxShadow:
          "0 60px 120px rgba(15,23,42,0.28), 0 20px 40px rgba(15,23,42,0.18)",
        ...style,
      }}
    >
      <div
        style={{
          position: "relative",
          width: "100%",
          height: "100%",
          borderRadius: width * 0.12,
          overflow: "hidden",
          backgroundColor: C.bg,
        }}
      >
        {children}
        <div
          style={{
            position: "absolute",
            top: width * 0.025,
            left: "50%",
            translate: "-50% 0",
            width: width * 0.28,
            height: width * 0.075,
            borderRadius: 999,
            backgroundColor: C.ink,
          }}
        />
      </div>
    </div>
  );
};
