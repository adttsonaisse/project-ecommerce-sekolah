# DESIGN.md — EduCart Visual & UX Direction

> Direction identity: **Editorial Sekolah Modern**
> Brand: **EduCart** — Marketplace komunitas sekolah dan portal operasional UP Jurusan / Picket / Seller / Admin.

---

## Design Reads & Liveliness Dials

- **Buyer Storefront:** `Reading this as: school community e-commerce storefront for students, teachers, and school staff, in an Editorial Sekolah Modern style, dial ENERGY 2 / RHYTHM 2 / MOTION 1.`
- **Operations Console (Admin, Admin Jurusan, Picket, Seller):** `Reading this as: multi-role school marketplace operations console for Admin, Admin Jurusan, Picket Officer, and Seller, in a crisp dark-rail Editorial Sekolah Modern ops style, dial ENERGY 1 / RHYTHM 1 / MOTION 1.`

---

## Verified WCAG AA Color System

Palette follows a disciplined **2 core + 1 accent** discipline plus neutral bases (R-29):

### 1. Buyer Editorial Surface
- **Canvas (`--buyer-bg`):** `#FAF9F6` (warm paper ivory — separates EduCart from sterile default white/grey SaaS templates)
- **Card Surface:** `#FFFFFF`
- **Subtle Surface (`--buyer-subtle`):** `#F3F1EC`
- **Warm Border (`--buyer-border`):** `#E6E2D8`
- **Primary Ink:** `#111827` (16.85:1 on `#FAF9F6`)
- **Secondary Ink:** `#4B5563` (7.18:1 on `#FAF9F6`)
- **Muted Ink (`--buyer-muted`):** `#57534E` (7.25:1 on `#FAF9F6`, 7.63:1 on `#FFFFFF`)

### 2. Core Brand Primary & Single Accent
- **Brand Cobalt (`--primary`):** `#0059B8` (6.73:1 on white, 6.39:1 on `#FAF9F6`, 6.73:1 white text on `#0059B8`)
- **Brand Hover (`--primary-hover`):** `#004999` (8.70:1 white text)
- **Brand Soft Tint:** `#EDF4FC` with `#004999` text (7.85:1)
- **Rule:** `#0080FF` is retired from text/button fills on white because it fails WCAG AA for normal text (3.80:1).
- **Single Secondary Accent (Pre-Order & featured callouts only):** Warm Amber `#92400E` on `#FEF3C7` (6.37:1) and `#B45309` on `#FFFBEB` (4.84:1).

### 3. Operations Shell & Workspace (Admin, Admin Jurusan, Picket, Seller)
- **Signature Dark Navigation Rail (`--sidebar`):** `#0F172A` slate-navy
  - Hover / Active item background: `#1E293B`
  - Active item indicator bar: `#38BDF8` (8.33:1 on `#0F172A`)
  - Active text: `#F8FAFC` (13.98:1 on `#1E293B`)
  - Nav text: `#CBD5E1` (12.02:1 on `#0F172A`)
  - Quiet group labels: `#94A3B8` (6.96:1 on `#0F172A`)
- **Ops Workspace Canvas:** `#F6F7F9`
- **Ops Card Surface:** `#FFFFFF` with `#E2E8F0` border
- **Ops Muted Ink:** `#475569` (7.07:1 on `#F6F7F9`). Never use `text-slate-400` on white/light surfaces.

### 4. Semantic Status Tokens (AA Verified)
- **Success:** `#166534` on `#DCFCE7` (6.49:1)
- **Warning:** `#92400E` on `#FEF3C7` (6.37:1)
- **Danger:** `#991B1B` on `#FEE2E2` (6.80:1)
- **Info:** `#004999` on `#EDF4FC` (7.85:1)
- **Neutral:** `#334155` on `#F1F5F9` (9.45:1)

---

## Typography

- **Display & Headings (`--font-heading`):** `Plus Jakarta Sans Variable` — modern Indonesian-crafted geometric sans with approachable warmth and editorial presence for EduCart storefronts and console headers.
- **UI & Body (`--font-sans`):** `Inter Variable` — crisp legibility in dense tables, order ledgers, and mobile cards, paired with `tabular-nums` for Rupiah prices, quantities, and counters.

---

## Structural Rules & One-Line Purpose Record (R-31)

1. **Why warm paper (`#FAF9F6`) vs cool slate (`#F6F7F9`):** Separates the community shopping experience from the dark-rail operational workspace so users know immediately whether they are shopping or operating.
2. **Why dark slate-navy sidebar (`#0F172A`) across all 4 ops roles:** Creates an unmistakable unified EduCart operations shell that never looks like default Laravel Starter Kit chrome.
3. **Why flat bordered cards (`rounded-xl`) with shadow reserved for floating surfaces:** Eliminates heavy floating card blur and keeps visual elevation strictly for dropdowns, dialogs, and mobile sticky action bars (R-12).
4. **Why `WorkspacePage` + `Workspace*` primitives across Admin, Admin Jurusan, Picket, and Seller:** Guarantees 100% consistent spacing, header structure, filter bars, status badges, pagination, and responsive table-to-card behavior across every role.
5. **Why `min-h-11` (`44px`) touch targets and conditional bottom-nav suppression:** Mobile buyers and POS officers operate one-handed; sticky purchase/checkout/POS bars own the bottom edge exclusively when present so bottom navigation never collides with CTAs (R-03).
6. **Why `/educart.png` instead of `/svgeducart.svg` (6.57 MB):** Cuts ~6.5 MB of wasted payload from every page load and browser tab icon (R-40).
