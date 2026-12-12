import React from "react";
import {
  BookOpen,
  Coffee,
  CupSoda,
  PenLine,
  Sandwich,
  Shirt,
  UtensilsCrossed,
} from "lucide-react";
import { AbsoluteFill } from "remotion";

const ICONS = {
  coffee: Coffee,
  soda: CupSoda,
  sandwich: Sandwich,
  noodles: UtensilsCrossed,
  pen: PenLine,
  book: BookOpen,
  shirt: Shirt,
} as const;

export type ProductPhotoProps = {
  icon: keyof typeof ICONS;
  tint: string;
  color: string;
};

/** Square product "photo" for the demo catalogue: soft tint + large glyph. */
export const ProductPhoto: React.FC<ProductPhotoProps> = ({ icon, tint, color }) => {
  const Icon = ICONS[icon];
  return (
    <AbsoluteFill
      style={{
        backgroundColor: tint,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          position: "absolute",
          width: 520,
          height: 520,
          borderRadius: 999,
          backgroundColor: "rgba(255,255,255,0.45)",
        }}
      />
      <Icon size={360} color={color} strokeWidth={1.6} />
    </AbsoluteFill>
  );
};
