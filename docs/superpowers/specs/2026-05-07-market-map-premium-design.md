# Market Map Premium Design

**Date:** 2026-05-07  
**Scope:** `src/app/dashboard/market/page.tsx`, `src/components/market/MarketMap.tsx`

---

## 1. Remove Market Listings Table

Remove the entire bottom table panel from the market analysis page.

**Files changed:** `market/page.tsx`

**What is removed:**
- The table header section (lines ~644–666): title "Market Listings" / "{Make} {Model} Competitors", subtitle, and sort buttons
- The table panel (lines ~668–739): the `<div>` containing the `<table>` with Year, Vehicle, Condition, Price, Mileage, Drivetrain, Color, vs Market, Listing columns
- Dead state: `sortCol`, `sortAsc`, `showTable` (and `setSortAsc`, `setSortCol`, `setShowTable`)
- Dead handler: `handleSort`
- Dead derived: `sortedComps` (the sorted memo — `comps` state itself stays since it feeds the KPI strip)

**What remains:**
- Left filters sidebar (unchanged)
- Center: map (46% height) + KPI strip + two charts (price-by-year + distribution)
- Right insights panel (unchanged)

---

## 2. Light-Themed Premium Map

**Files changed:** `MarketMap.tsx`

### Tile Layer
- **From:** `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png`
- **To:** `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png`

### Map Container Background
- **From:** `background: '#0d1117'`
- **To:** `background: '#e8edf2'` (matches light tile color during load)

### Loading State (in `market/page.tsx`)
- Update loading div background from `#0d1117` to `#e8edf2`

### Legend (bottom-left overlay)
- Background: `rgba(255,255,255,0.92)`
- Border: `1px solid rgba(0,0,0,0.08)`
- Label color: `#64748b` (slate-500)
- Item text: `#374151` (gray-700)
- Count text: `#94a3b8` (slate-400)
- Shadow: `0 4px 24px rgba(0,0,0,0.12)`

### Active Listings Badge (top-left overlay)
- Background: `rgba(255,255,255,0.92)`
- Border: `1px solid rgba(0,0,0,0.08)`
- Text: `#1e293b` (slate-800)
- Dot: keep `#6366f1` with glow
- Shadow: `0 4px 16px rgba(0,0,0,0.10)`

### Marker Bubbles (`markerHtml`)
Keep identical colors (indigo/green/amber/red) — they read well on light maps. Slightly reduce glow opacity to avoid over-brightness on white background:
- Glow values reduced by ~20% (e.g. `rgba(99,102,241,0.35)` instead of `0.55`)

---

## 3. Hover Preview Card

**Files changed:** `MarketMap.tsx`

### Interaction Model
- **Trigger:** `mouseover` on a Leaflet `Marker`
- **Dismiss:** `mouseout` on the same marker
- **No click required** — replaces the existing Leaflet `<Popup>`

### State (inside `MarketMap`)
```ts
const [hovered, setHovered] = useState<{
  vehicle: PinnedVehicle,
  x: number,
  y: number
} | null>(null)
```

### Position Calculation
Uses a `useMap()` child component (`HoverCard`) that has access to the Leaflet map instance. On marker `mouseover`, call:
```ts
const point = map.latLngToContainerPoint([v.lat, v.lng])
setHovered({ vehicle: v, x: point.x, y: point.y })
```

### Card Positioning
- Positioned absolutely inside the map container `div`
- Default: appears above-right of the marker (`transform: translate(-50%, calc(-100% - 14px))`)
- Edge detection: if `x > containerWidth - 220`, shift left; if `y < 180`, flip below

### Card Contents (light/premium style)
```
┌──────────────────────────┐
│  [vehicle image 100px h] │  ← object-cover, rounded-t-xl, bg-slate-100 fallback
├──────────────────────────┤
│  [STATUS BADGE]          │  ← colored pill (indigo/green/amber/red)
│  2021 Toyota Camry       │  ← font-bold text-slate-900 text-sm
│  XSE V6                  │  ← text-slate-400 text-xs
│                          │
│  $28,500   124,000 mi    │  ← price large+colored, mileage muted
│                          │
│  1HGBH41JXMN109186       │  ← VIN monospace text-[9px] text-slate-300
└──────────────────────────┘
```

**Card styles:**
- Background: `white`
- Border-radius: `14px`
- Border: `1px solid rgba(0,0,0,0.08)`
- Shadow: `0 8px 32px rgba(0,0,0,0.18), 0 2px 8px rgba(0,0,0,0.08)`
- Width: `200px`
- Animation: `opacity 0 → 1` over `150ms`
- z-index: `2000`

### Vehicle Type Extension
Add `image_url?: string` to the `Vehicle` interface so the card can render photos.

### Remove Existing Popup
Remove `<Popup>` and `popupHtml()` from `MarketMap.tsx` — the hover card replaces it entirely.

---

## Architecture Summary

| File | Change |
|------|--------|
| `market/page.tsx` | Remove table panel + dead state; update map loading bg |
| `MarketMap.tsx` | Light tile layer, light overlay styles, replace Popup with hover card |

No new files. No new dependencies.
