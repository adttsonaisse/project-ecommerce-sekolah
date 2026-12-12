import React from "react";
import {
  Check,
  ClipboardList,
  House,
  MessageCircle,
  Plus,
  Search,
  ShoppingBag,
  User,
} from "lucide-react";
import { C, easeOut, fontFamily, mix, pop, prog } from "../theme";
import { PRODUCTS, ProductArt, type Product } from "./Kit";

/**
 * Mobile Buyer Home (SmeCart.pen `rakxc`), laid out at 390px design width.
 * `f` is the scene-local frame; `tapAt` is when the "+" on the first card is pressed.
 */
export const MobileHome: React.FC<{ f: number; tapAt: number }> = ({
  f,
  tapAt,
}) => {
  const added = f >= tapAt + 3;
  const bump = prog(f, tapAt + 3, tapAt + 15, pop);
  return (
    <div
      style={{
        width: 390,
        height: 830,
        fontFamily,
        color: C.ink,
        backgroundColor: C.bg,
        position: "relative",
      }}
    >
      {/* Status bar */}
      <div
        style={{
          height: 54,
          display: "flex",
          alignItems: "center",
          padding: "8px 32px 0",
          fontSize: 16,
          fontWeight: 600,
        }}
      >
        9:41
      </div>

      <div
        style={{
          padding: "4px 16px 0",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {/* Greeting + cart */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div style={{ fontSize: 12, fontWeight: 500, color: C.muted }}>
              Halo, Raka · XI RPL 2
            </div>
            <div style={{ fontSize: 21, fontWeight: 800, letterSpacing: -0.4 }}>
              Mau jajan apa hari ini?
            </div>
          </div>
          <div
            style={{
              position: "relative",
              width: 44,
              height: 44,
              borderRadius: 999,
              backgroundColor: added ? C.accent : C.ink,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ShoppingBag size={20} color="#fff" strokeWidth={2.2} />
            <div
              style={{
                position: "absolute",
                top: -4,
                right: -4,
                minWidth: 20,
                height: 20,
                borderRadius: 999,
                backgroundColor: "#fff",
                color: C.accent,
                border: `2px solid ${C.bg}`,
                fontSize: 11,
                fontWeight: 800,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                scale: String(added ? mix(1.6, 1, bump) : 1),
              }}
            >
              {added ? 2 : 1}
            </div>
          </div>
        </div>

        {/* Search */}
        <div
          style={{
            height: 46,
            borderRadius: 16,
            backgroundColor: C.card,
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "0 16px",
            fontSize: 13,
            fontWeight: 500,
            color: C.muted,
          }}
        >
          <Search size={17} color={C.muted} />
          Cari kopi, risol, pulpen…
        </div>

        {/* How it works */}
        <div
          style={{
            borderRadius: 24,
            backgroundColor: C.accent,
            padding: 16,
            color: "#fff",
          }}
        >
          <div
            style={{
              fontSize: 10,
              fontWeight: 700,
              letterSpacing: 1,
              color: C.onAccent,
            }}
          >
            CARA PESAN
          </div>
          <div style={{ fontSize: 16, fontWeight: 800, marginTop: 4 }}>
            Pesan online, ambil di outlet
          </div>
          <div style={{ display: "flex", gap: 6, marginTop: 12 }}>
            {["Pesan", "Disiapkan", "Ambil · tunai"].map((s, i) => (
              <div
                key={s}
                style={{
                  flex: 1,
                  borderRadius: 999,
                  backgroundColor: "rgba(255,255,255,0.15)",
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "7px 0",
                  textAlign: "center",
                }}
              >
                {i + 1}. {s}
              </div>
            ))}
          </div>
        </div>

        {/* Popular */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 800 }}>Populer hari ini</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: C.accent }}>
            Lihat semua
          </div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {["Semua", "Kantin", "Koperasi", "UP Jurusan"].map((c, i) => (
            <div
              key={c}
              style={{
                borderRadius: 999,
                padding: "8px 14px",
                fontSize: 12,
                fontWeight: 700,
                backgroundColor: i === 0 ? C.ink : C.card,
                color: i === 0 ? "#fff" : C.ink,
              }}
            >
              {c}
            </div>
          ))}
        </div>

        {/* Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 10,
          }}
        >
          {PRODUCTS.map((p, i) => (
            <MobileCard
              key={p.name}
              product={p}
              enter={prog(f, 14 + i * 5, 34 + i * 5)}
              tapped={i === 0 ? prog(f, tapAt - 2, tapAt + 10) : 0}
              added={i === 0 && added}
            />
          ))}
        </div>
      </div>

      {/* Tab bar */}
      <div
        style={{
          position: "absolute",
          left: 16,
          right: 16,
          bottom: 22,
          height: 60,
          borderRadius: 999,
          backgroundColor: "rgba(255,255,255,0.92)",
          boxShadow: "0 8px 24px rgba(15,23,42,0.1)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-around",
          padding: "0 8px",
        }}
      >
        {[House, Search, ClipboardList, MessageCircle, User].map((Icon, i) => (
          <div
            key={i}
            style={{
              height: 44,
              padding: i === 0 ? "0 16px" : "0 10px",
              borderRadius: 999,
              backgroundColor: i === 0 ? C.accentSoft : "transparent",
              display: "flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12,
              fontWeight: 700,
              color: C.accent,
            }}
          >
            <Icon size={20} color={i === 0 ? C.accent : C.muted} />
            {i === 0 ? "Home" : null}
          </div>
        ))}
      </div>
    </div>
  );
};

const MobileCard: React.FC<{
  product: Product;
  enter: number;
  tapped: number;
  added: boolean;
}> = ({ product, enter, tapped, added }) => {
  const press = tapped > 0 && tapped < 1 ? 1 - Math.sin(tapped * Math.PI) * 0.18 : 1;
  return (
    <div
      style={{
        borderRadius: 20,
        backgroundColor: C.card,
        padding: 8,
        opacity: enter,
        translate: `0px ${mix(40, 0, enter)}px`,
      }}
    >
      <ProductArt product={product} height={104} radius={14} />
      <div style={{ padding: "8px 4px 2px" }}>
        <div style={{ fontSize: 10, fontWeight: 600, color: C.muted }}>
          {product.outlet}
        </div>
        <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>
          {product.name}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 6,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 800 }}>{product.price}</div>
          <div style={{ position: "relative", width: 28, height: 28 }}>
            {tapped > 0 && tapped < 1 ? (
              <div
                style={{
                  position: "absolute",
                  left: 14,
                  top: 14,
                  width: 80,
                  height: 80,
                  borderRadius: 999,
                  backgroundColor: C.accent,
                  translate: "-50% -50%",
                  scale: String(mix(0.2, 1.2, easeOut(tapped))),
                  opacity: (1 - tapped) * 0.35,
                }}
              />
            ) : null}
            <div
              style={{
                position: "absolute",
                inset: 0,
                borderRadius: 999,
                backgroundColor: added ? C.accent : C.ink,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                scale: String(press),
              }}
            >
              {added ? (
                <Check size={16} color="#fff" strokeWidth={3} />
              ) : (
                <Plus size={16} color="#fff" strokeWidth={3} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
