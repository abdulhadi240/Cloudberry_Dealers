# Inventory Redesign

**Date:** 2026-05-07
**Scope:** inventory page stats, full add-vehicle form, vehicle detail listing page

## Part 1 — Stats Cards (`inventory/page.tsx`)
5 stat cards above the table: Total Vehicles, Active Listings, Avg Price, Total Value, Without Images. Derived from existing `items` state. Row clicks navigate to `/dashboard/inventory/[id]`. "Add New Vehicle" button navigates to `/dashboard/inventory/new`.

## Part 2 — Add Vehicle Page (`inventory/new/page.tsx`)
Full-page form with 8 sections: Overview (year/make/model/trim/condition), Identification (VIN/stock#), Pricing (price/MSRP), Specs (mileage/fuel/trans/drivetrain/engine/MPG), Appearance (ext/int color), Description (textarea), Photos (URL list with live preview), Publish To (marketplace toggles). On save: insert vehicles + vehicle_listings + vehicle_images rows, redirect to inventory.

## Part 3 — Vehicle Detail Page (`inventory/[id]/page.tsx`)
Marketplace-style listing: image gallery with main photo + thumbnail strip, hero with title/price/badge, quick specs bar (5 chips), two-column body (spec table left, pricing card right), description block. Has Edit and Back buttons.
