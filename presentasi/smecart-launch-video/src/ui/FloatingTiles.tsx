import React from "react";
import { useCurrentFrame } from "remotion";
import { mix, prog } from "../theme";
import { PRODUCTS } from "./Kit";

// Background product tiles at different depths: far ones are small and blurred,
// near ones large and sharp-ish, each drifting at its own parallax speed.
const TILES = [
  { p: 0, x: 120, y: 260, size: 180, depth: 0.4, rot: -12 },
  { p: 2, x: 860, y: 360, size: 150, depth: 0.25, rot: 10 },
  { p: 3, x: 90, y: 1520, size: 210, depth: 0.55, rot: 8 },
  { p: 1, x: 900, y: 1450, size: 240, depth: 0.7, rot: -9 },
  { p: 2, x: 300, y: 1760, size: 120, depth: 0.2, rot: 14 },
  { p: 0, x: 760, y: 120, size: 110, depth: 0.15, rot: -6 },
];

export const FloatingTiles: React.FC<{ enterAt?: number; drift?: number }> = ({
  enterAt = 0,
  drift = 1,
}) => {
  const f = useCurrentFrame();
  return (
    <>
      {TILES.map((t, i) => {
        const product = PRODUCTS[t.p];
        const Icon = product.icon;
        const enter = prog(f, enterAt + i * 3, enterAt + 24 + i * 3);
        const dy = -f * drift * (0.6 + t.depth * 1.6);
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: t.x - t.size / 2,
              top: t.y - t.size / 2,
              width: t.size,
              height: t.size,
              borderRadius: t.size * 0.28,
              backgroundColor: product.tint,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              opacity: enter * mix(0.45, 0.95, t.depth),
              filter: `blur(${mix(9, 1, t.depth)}px)`,
              translate: `0px ${dy + mix(120, 0, enter)}px`,
              rotate: `${t.rot + f * 0.08 * (i % 2 ? 1 : -1)}deg`,
              scale: String(mix(0.6, 1, enter)),
            }}
          >
            <Icon size={t.size * 0.48} color={product.iconColor} strokeWidth={1.75} />
          </div>
        );
      })}
    </>
  );
};
