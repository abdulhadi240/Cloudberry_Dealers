'use client'

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import dynamic from 'next/dynamic'
import {
  ChevronDown, ArrowUpRight, ArrowDownRight, Zap, Loader2,
  CheckCircle2, Activity, Search,
  RefreshCw, SlidersHorizontal, TrendingUp, ExternalLink, X, Menu,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine,
  ScatterChart, Scatter, ZAxis,
} from 'recharts'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase'
import ComparisonPanel from '@/components/market/ComparisonPanel'
import { STATE_CENTERS, parseStateFromLocation } from '@/lib/geo'

const MarketMap = dynamic(() => import('@/components/market/MarketMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center text-xs text-slate-500" style={{ background: '#e8edf2' }}>
      <Loader2 className="w-4 h-4 animate-spin mr-2 text-indigo-400" /> Loading Map…
    </div>
  ),
})

// ─── Constants ────────────────────────────────────────────────────────────────
const FUEL_TYPES  = ['Gasoline', 'Diesel', 'Hybrid', 'Electric']
const DRIVETRAINS = ['FWD', 'RWD', 'AWD', '4WD']
const CONDITIONS  = ['new', 'used', 'cpo']
const RADII       = ['25 mi', '50 mi', '100 mi', '200 mi', '500 mi', 'National']
const BAR_COLORS  = ['#6366f1','#10b981','#f59e0b','#3b82f6','#8b5cf6','#ec4899','#14b8a6','#f97316']

// ─── Helpers ──────────────────────────────────────────────────────────────────
function buildPriceByYear(comps: any[]) {
  const map: Record<number, number[]> = {}
  for (const c of comps) {
    if (!c.year || !c.price) continue
    if (!map[c.year]) map[c.year] = []
    map[c.year].push(c.price)
  }
  return Object.entries(map)
    .map(([year, prices]) => ({
      year: Number(year),
      avg:  Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
      count: prices.length,
    }))
    .sort((a, b) => a.year - b.year)
}


// ─── Tooltip components ───────────────────────────────────────────────────────
function YearTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-slate-900 border border-slate-700 text-white px-3 py-2.5 rounded-xl shadow-2xl text-xs">
      <p className="font-bold text-sm">{d.year}</p>
      <p>Avg: <span className="text-emerald-400 font-bold">${d.avg?.toLocaleString()}</span></p>
      <p className="text-slate-400">{d.count} listing{d.count !== 1 ? 's' : ''}</p>
    </div>
  )
}


function ScatterTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0]?.payload
  if (!d) return null
  return (
    <div className="bg-slate-900 border border-slate-700 text-white px-3 py-2.5 rounded-xl shadow-2xl text-xs">
      <p className="font-bold text-slate-200 mb-1 max-w-[160px] truncate">{d.dealer || 'Unknown Dealer'}</p>
      <p>Price: <span className="text-emerald-400 font-bold">${d.y?.toLocaleString()}</span></p>
      <p className="text-slate-400">{d.x?.toLocaleString()} mi</p>
      {d.isSelected && <p className="text-indigo-400 font-bold mt-0.5">← Selected</p>}
    </div>
  )
}

function CompTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-slate-900 border border-slate-700 text-white px-3 py-2.5 rounded-xl shadow-2xl text-xs">
      <p className="font-bold text-slate-300 mb-1 max-w-[160px] truncate">{d.label}</p>
      <p>Price: <span className="text-emerald-400 font-bold">${d.price?.toLocaleString()}</span></p>
      {d.mileage > 0 && <p className="text-slate-400">{d.mileage?.toLocaleString()} mi</p>}
    </div>
  )
}

// ─── Small UI helpers ─────────────────────────────────────────────────────────
function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all',
        active ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm' : 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300'
      )}
    >
      {label}
    </button>
  )
}

// ─── Market Insights panel (shown when nothing is selected) ───────────────────
function MarketInsightsPanel({ vehicles, marketAvg, allPrices, myPrice, comps, makes }: {
  vehicles: any[]
  marketAvg: number
  allPrices: number[]
  myPrice: number
  comps: any[]
  makes: string[]
}) {
  const fuelSegments = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const v of vehicles) {
      const ft = (v.fuel_type ?? '').toLowerCase()
      const key =
        ft.includes('electric') && !ft.includes('hybrid') ? 'Electric (EV)' :
        ft.includes('plug-in hybrid')                     ? 'Plug-in Hybrid' :
        ft.includes('hybrid')                             ? 'Hybrid'         :
        ft.includes('diesel')                             ? 'Diesel'         : 'Gasoline'
      counts[key] = (counts[key] || 0) + 1
    }
    const total = vehicles.length || 1
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([label, count]) => ({ label, count, pct: Math.round((count / total) * 100) }))
  }, [vehicles])

  const avgDOM = useMemo(() => {
    const valid = vehicles.filter(v => v.first_seen_at)
    if (!valid.length) return null
    const now = Date.now()
    return Math.round(
      valid.reduce((s, v) => s + (now - new Date(v.first_seen_at).getTime()) / 86_400_000, 0) / valid.length
    )
  }, [vehicles])

  const underMarketPct = useMemo(() => {
    if (!marketAvg || !allPrices.length) return null
    return Math.round((allPrices.filter(p => p < marketAvg).length / allPrices.length) * 100)
  }, [allPrices, marketAvg])

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3">
      {/* Fuel / Segment Composition */}
      <div className="p-3.5 bg-indigo-50 rounded-xl border border-indigo-100">
        <h4 className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
          <Zap className="w-3 h-3" /> Market Composition
        </h4>
        {fuelSegments.length === 0 ? (
          <p className="text-xs text-slate-400">Loading…</p>
        ) : (
          <div className="space-y-2">
            {fuelSegments.map(({ label, count, pct }) => (
              <div key={label}>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="font-medium text-slate-700">{label}</span>
                  <span className="font-bold text-indigo-700">{count} <span className="text-slate-400 font-normal">({pct}%)</span></span>
                </div>
                <div className="h-1.5 bg-indigo-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-indigo-400" style={{ width: `${pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Market snapshot */}
      <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-sm">
        <div className="flex items-center justify-between mb-2.5">
          <h4 className="text-xs font-bold">Market Snapshot</h4>
          <Activity className="w-3.5 h-3.5 text-indigo-600" />
        </div>
        <div className="space-y-2">
          {avgDOM != null && (
            <div className="flex justify-between items-center">
              <span className="text-[10px] text-slate-500 font-semibold">Avg Days on Market</span>
              <span className="text-xs font-black text-slate-900">{avgDOM}d</span>
            </div>
          )}
          {underMarketPct != null && (
            <div className="flex justify-between items-center">
              <span className="text-[10px] text-slate-500 font-semibold">Priced Under Avg</span>
              <span className="text-xs font-black text-emerald-600">{underMarketPct}%</span>
            </div>
          )}
          {underMarketPct != null && (
            <>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-indigo-500"
                  style={{ width: `${underMarketPct}%` }}
                />
              </div>
              <p className="text-[10px] text-slate-400">{underMarketPct}% of listings are below market average</p>
            </>
          )}
        </div>
      </div>

      <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-sm">
        <h4 className="text-xs font-bold mb-2.5">Market Price Band</h4>
        {marketAvg > 0 ? (
          <div className="space-y-2">
            {[
              { label: 'Market High', value: allPrices.length ? Math.max(...allPrices) : 0, cls: 'text-red-500'     },
              { label: 'Market Avg',  value: marketAvg,                                     cls: 'text-amber-500'   },
              { label: 'Market Low',  value: allPrices.length ? Math.min(...allPrices) : 0, cls: 'text-emerald-600' },
            ].map(({ label, value, cls }) => (
              <div key={label} className="flex justify-between items-center">
                <span className="text-[10px] text-slate-400 font-semibold">{label}</span>
                <span className={cn('text-xs font-bold', cls)}>${value.toLocaleString()}</span>
              </div>
            ))}
            {myPrice > 0 && (
              <div className="pt-2 mt-1 border-t border-slate-100 flex justify-between items-center">
                <span className="text-[10px] font-bold text-indigo-600">Selected</span>
                <span className="text-xs font-bold text-indigo-600">${myPrice.toLocaleString()}</span>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-400">Loading…</p>
        )}
      </div>

      <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-sm">
        <h4 className="text-xs font-bold mb-2.5">Top Makes in Market</h4>
        {(() => {
          const counts: Record<string, number> = {}
          for (const v of vehicles) if (v.make) counts[v.make] = (counts[v.make] || 0) + 1
          return Object.entries(counts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([mk, cnt], i) => (
              <div key={mk} className="mb-2">
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="font-medium text-slate-600">{mk}</span>
                  <span className="font-bold text-slate-900">{cnt}</span>
                </div>
                <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full" style={{
                    width: `${Math.round((cnt / Math.max(...Object.values(counts))) * 100)}%`,
                    backgroundColor: BAR_COLORS[i % BAR_COLORS.length] + 'cc',
                  }} />
                </div>
              </div>
            ))
        })()}
      </div>

      <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-sm">
        <h4 className="text-xs font-bold mb-2.5 flex items-center gap-1.5">
          <TrendingUp className="w-3.5 h-3.5 text-indigo-600" /> Market Supply
        </h4>
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: 'Total DB',    value: vehicles.length.toLocaleString() },
            { label: 'With Price',  value: allPrices.length.toLocaleString() },
            { label: 'Makes',       value: makes.length.toString() },
            { label: 'Comps',       value: comps.length.toString() },
          ].map(({ label, value }) => (
            <div key={label} className="bg-slate-50 rounded-lg p-2">
              <p className="text-[9px] text-slate-400 font-medium leading-tight">{label}</p>
              <p className="text-sm font-black text-slate-900 mt-0.5">{value}</p>
            </div>
          ))}
        </div>
      </div>

      <p className="text-center text-[10px] text-slate-400 pb-2">
        Click any map pin to compare
      </p>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function MarketAnalysisPage() {
  const supabase = createClient()

  // ── Filter state ─────────────────────────────────────────────────────────────
  const [zipCode,     setZipCode]     = useState('')
  const [geoState,    setGeoState]    = useState<string | null>(null)
  const [userCoords,  setUserCoords]  = useState<[number, number] | null>(null)
  const [radius,      setRadius]      = useState('National')
  const [makeFilter,  setMakeFilter]  = useState('All Makes')
  const [modelFilter, setModelFilter] = useState('All Models')
  const [yearFrom,    setYearFrom]    = useState('')
  const [yearTo,      setYearTo]      = useState('')
  const [priceMin,    setPriceMin]    = useState('')
  const [priceMax,    setPriceMax]    = useState('')
  const [mileageMax,  setMileageMax]  = useState(200000)
  const [conditions,  setConditions]  = useState<string[]>([])
  const [fuelTypes,   setFuelTypes]   = useState<string[]>([])
  const [drivetrains, setDrivetrains] = useState<string[]>([])

  // ── Mobile UI state ──────────────────────────────────────────────────────────
  const [showFilters, setShowFilters] = useState(false)

  // ── VIN search ───────────────────────────────────────────────────────────────
  const [vinInput,   setVinInput]   = useState('')
  const [vinLoading, setVinLoading] = useState(false)
  const [vinError,   setVinError]   = useState('')

  // ── Data state ───────────────────────────────────────────────────────────────
  const [loading,     setLoading]     = useState(true)
  const [vehicles,    setVehicles]    = useState<any[]>([])
  const [makes,       setMakes]       = useState<string[]>([])
  const [models,      setModels]      = useState<string[]>([])
  const [selected,    setSelected]    = useState<any>(null)
  const [comps,       setComps]       = useState<any[]>([])
  const [compLoading, setCompLoading] = useState(false)

  // ── Dealer inventory ──────────────────────────────────────────────────────────
  const [myVehicleIds, setMyVehicleIds] = useState<Set<string>>(new Set())

  // ── Derived ──────────────────────────────────────────────────────────────────
  // Radius → set of state abbreviations whose center is within range
  const nearbyStates = useMemo(() => {
    if (!userCoords) return null
    const [uLat, uLng] = userCoords
    if (radius === 'National') return null // null = show all
    const r = parseInt(radius)
    // We compare against state geographic centers, which can be 100–200 mi from the
    // state border. Add a 150-mile buffer so states that border the radius aren't dropped.
    const effectiveR = r + 150
    const result = new Set<string>()
    for (const [abbr, [lat, lng]] of Object.entries(STATE_CENTERS)) {
      const distMiles = Math.hypot(lat - uLat, (lng - uLng) * Math.cos(uLat * Math.PI / 180)) * 69
      if (distMiles <= effectiveR) result.add(abbr)
    }
    return result
  }, [userCoords, radius])

  const displayVehicles = useMemo(() => {
    if (!nearbyStates) return vehicles
    return vehicles.filter(v => {
      const state = parseStateFromLocation(v.dealer_location)
      // No parseable state → no way to determine distance, exclude from radius filter
      if (!state) return false
      return nearbyStates.has(state)
    })
  }, [vehicles, nearbyStates])

  const allPrices   = useMemo(() => displayVehicles.map((v: any) => v.price).filter(Boolean), [displayVehicles])
  const compPrices  = useMemo(() => comps.map((c: any) => c.price).filter(Boolean), [comps])
  const marketAvg   = useMemo(() => {
    const prices = selected && compPrices.length ? compPrices : allPrices
    return prices.length ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0
  }, [selected, compPrices, allPrices])
  const myPrice     = selected?.price || 0
  const priceDiff   = marketAvg ? (((myPrice - marketAvg) / marketAvg) * 100) : 0
  const priceByYear = useMemo(() => buildPriceByYear(comps.length ? comps : displayVehicles), [comps, displayVehicles])
  const compChartData = useMemo(() => {
    if (!comps.length && !selected) return []
    const selectedIsOwn = selected && myVehicleIds.has(selected.id)

    // Start with comps; if the selected car is the user's own, inject it into the list
    // (comps query excludes selected.id, so it would be missing otherwise)
    let rows: any[] = comps.filter((c: any) => c.price > 0)
    if (selectedIsOwn && selected.price > 0) {
      rows = [...rows, { ...selected, _ownEntry: true }]
    }

    const sorted = rows.sort((a: any, b: any) => a.price - b.price).slice(0, 20)

    // Min/max only over market (non-own) bars for green/red coloring
    const marketPrices = sorted.filter((c: any) => !myVehicleIds.has(c.id) && !c._ownEntry).map((c: any) => c.price)
    const minP = marketPrices.length ? Math.min(...marketPrices) : -1
    const maxP = marketPrices.length ? Math.max(...marketPrices) : -1

    return sorted.map((c: any, i: number) => {
      const isOwn = myVehicleIds.has(c.id) || c._ownEntry
      const name  = c._ownEntry ? 'My Listing' : (c.dealer || `Dealer ${i + 1}`)
      const fill  = isOwn                          ? '#6366f1'
                  : c.price === minP && minP !== maxP ? '#10b981'
                  : c.price === maxP                ? '#ef4444'
                  : '#cbd5e1'
      return {
        label:     name.length > 12 ? name.slice(0, 10) + '…' : name,
        fullLabel: name,
        price:     c.price,
        mileage:   c.mileage,
        isOwn,
        fill,
      }
    })
  }, [comps, myVehicleIds, selected])

  // Scatter data: comps when car selected, all display vehicles otherwise
  const scatterData = useMemo(() => {
    const selectedIsOwn = selected && myVehicleIds.has(selected.id)
    let source: any[] = selected && comps.length ? comps : displayVehicles
    // Inject selected own car (comps query excludes it)
    if (selectedIsOwn && selected.price > 0 && selected.mileage > 0) {
      source = [...source, { ...selected, _ownEntry: true }]
    }
    return source
      .filter((v: any) => v.price > 0 && v.mileage > 0)
      .map((v: any) => ({
        x:          v.mileage,
        y:          v.price,
        dealer:     v._ownEntry ? 'My Listing' : (v.dealer || v.dealer_location || null),
        isOwn:      myVehicleIds.has(v.id) || v._ownEntry,
        isSelected: v._ownEntry || (selected ? v.id === selected.id : false),
      }))
  }, [selected, comps, displayVehicles, myVehicleIds])

  // User's own price for the selected make/model/year (for reference line)
  const myOwnPrice = useMemo(() => {
    if (!selected) return 0
    if (myVehicleIds.has(selected.id)) return selected.price
    const ownMatch = displayVehicles.find((v: any) =>
      myVehicleIds.has(v.id) &&
      v.make  === selected.make  &&
      v.model === selected.model &&
      v.year  === selected.year
    )
    return (ownMatch as any)?.price || 0
  }, [selected, displayVehicles, myVehicleIds])

  const kpis = useMemo(() => {
    if (selected && compPrices.length) {
      return [
        { label: 'Selected Price',   value: myPrice ? `$${myPrice.toLocaleString()}` : '—',
          trend: priceDiff <= 0 ? 'up' as const : 'down' as const,
          sub: `${selected.year} ${selected.make} ${selected.model}` },
        { label: 'Avg Competition',  value: marketAvg ? `$${marketAvg.toLocaleString()}` : '—',
          trend: 'neutral' as const, sub: `${compPrices.length} comparable listings` },
        { label: 'Price Range',      value: `$${Math.min(...compPrices).toLocaleString()} – $${Math.max(...compPrices).toLocaleString()}`,
          trend: 'neutral' as const, sub: 'competition min → max' },
      ]
    }
    return [
      { label: 'Avg Market Price', value: marketAvg ? `$${marketAvg.toLocaleString()}` : '—',
        trend: 'neutral' as const, sub: `${allPrices.length} listings` },
      { label: 'Selected Price',   value: myPrice ? `$${myPrice.toLocaleString()}` : '—',
        trend: priceDiff <= 0 ? 'up' as const : 'down' as const, sub: 'vs market avg' },
      { label: 'vs Market',        value: myPrice && marketAvg ? `${priceDiff > 0 ? '+' : ''}${priceDiff.toFixed(1)}%` : '—',
        trend: priceDiff <= 0 ? 'up' as const : 'down' as const, sub: 'price position' },
      { label: 'Competitor Count', value: displayVehicles.length.toString(),
        trend: 'neutral' as const, sub: 'total listings' },
      { label: 'Price Range',      value: allPrices.length ? `$${Math.min(...allPrices).toLocaleString()} – $${Math.max(...allPrices).toLocaleString()}` : '—',
        trend: 'neutral' as const, sub: 'min to max' },
    ]
  }, [marketAvg, myPrice, priceDiff, allPrices, compPrices, displayVehicles, selected])

  // ── Fetch dealer's own inventory IDs ─────────────────────────────────────────
  const fetchMyInventory = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    const { data: imports } = await supabase
      .from('user_vehicle_imports')
      .select('listing_id')
      .eq('user_id', user.id)

    if (!imports?.length) return

    const listingIds = imports.map((i: any) => i.listing_id).filter(Boolean)
    const { data: listings } = await supabase
      .from('vehicle_listings')
      .select('vehicle_id')
      .in('id', listingIds)

    if (listings) {
      setMyVehicleIds(new Set(listings.map((l: any) => l.vehicle_id).filter(Boolean)))
    }
  }, []) // eslint-disable-line

  // ── Fetch all market vehicles ─────────────────────────────────────────────────
  const fetchVehicles = useCallback(async () => {
    setLoading(true)
    // Query vehicle_listings as primary (better RLS coverage for market data)
    // join vehicles for make/model/year, skip dealers nested join (use raw_data.dealer instead)
    let query = supabase
      .from('vehicle_listings')
      .select(`
        id, price, mileage, detail_url, listing_status, first_seen_at, raw_data,
        vehicles (
          id, vin, stock_number, year, make, model, trim, condition,
          drivetrain, fuel_type, transmission, engine, exterior_color, city_mpg, highway_mpg
        )
      `)
      .not('vehicles', 'is', null)
      .limit(1000)

    const { data, error } = await query
    if (error) console.error('Market fetch error:', error.message)

    if (data) {
      const mapped = data
        .map((l: any) => {
          const v       = l.vehicles
          if (!v) return null
          const price   = l.price   || 0
          const mileage = l.mileage || 0
          if (priceMin && price < parseInt(priceMin)) return null
          if (priceMax && price > parseInt(priceMax)) return null
          if (mileage > mileageMax) return null
          const raw            = l.raw_data ?? {}
          const dealerLocation = raw.dealer?.location || raw.dealer?.city || null
          // client-side make/model/year/condition/fuel/drivetrain filters
          if (makeFilter  !== 'All Makes'  && v.make      !== makeFilter)  return null
          if (modelFilter !== 'All Models' && v.model     !== modelFilter) return null
          if (yearFrom    && v.year        <  parseInt(yearFrom))          return null
          if (yearTo      && v.year        >  parseInt(yearTo))            return null
          if (conditions.length  && !conditions.includes(v.condition))     return null
          if (fuelTypes.length   && !fuelTypes.includes(v.fuel_type))      return null
          if (drivetrains.length && !drivetrains.includes(v.drivetrain))   return null
          return {
            ...v,
            listing_id:      l.id,
            price,
            mileage,
            image_url:       raw.photos?.[0] || null,
            detail_url:      l.detail_url,
            dealer_location: dealerLocation,
            first_seen_at:   l.first_seen_at,
          }
        })
        .filter(Boolean)

      setVehicles(mapped)
      const uniqueMakes = [...new Set(mapped.map((v: any) => v.make).filter(Boolean))].sort() as string[]
      setMakes(uniqueMakes)
    }
    setLoading(false)
  }, [makeFilter, modelFilter, yearFrom, yearTo, conditions, fuelTypes, drivetrains, priceMin, priceMax, mileageMax]) // eslint-disable-line

  useEffect(() => {
    fetchVehicles()
    fetchMyInventory()

    // Auto-detect user's location → store coords + nearest state + actual zip
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude, longitude } = pos.coords
          setUserCoords([latitude, longitude])
          setRadius('50 mi') // default to 50mi once we have a real location
          // Nearest state
          let nearest = 'US'
          let minDist = Infinity
          for (const [abbr, [lat, lng]] of Object.entries(STATE_CENTERS)) {
            const d = Math.hypot(lat - latitude, lng - longitude)
            if (d < minDist) { minDist = d; nearest = abbr }
          }
          setGeoState(nearest)
          // Reverse-geocode for actual zip
          try {
            const res  = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=12`)
            const json = await res.json()
            const zip  = json?.address?.postcode?.split('-')[0]
            setZipCode(zip || `Near ${nearest}`)
          } catch {
            setZipCode(`Near ${nearest}`)
          }
        },
        () => { /* denied — stay national */ },
        { timeout: 6000 }
      )
    }
  }, []) // initial load only

  // Model list when make changes
  useEffect(() => {
    if (makeFilter !== 'All Makes') {
      const ms = [...new Set(vehicles.filter(v => v.make === makeFilter).map(v => v.model).filter(Boolean))].sort() as string[]
      setModels(ms)
    } else {
      setModels([])
    }
    setModelFilter('All Models')
  }, [makeFilter, vehicles])

  // Fetch comps when selected changes
  useEffect(() => {
    if (!selected) { setComps([]); return }
    ;(async () => {
      setCompLoading(true)
      const { data } = await supabase
        .from('vehicles')
        .select(`
          id, vin, year, make, model, trim, condition, drivetrain, fuel_type, exterior_color,
          vehicle_listings ( price, mileage, raw_data, detail_url, first_seen_at )
        `)
        .eq('make',  selected.make)
        .eq('model', selected.model)
        .eq('year',  selected.year)
        .neq('id',   selected.id)
        .limit(200)

      if (data) {
        const mapped = data.map((v: any) => {
          const l = v.vehicle_listings?.[0]
          return {
            ...v,
            price:        l?.price   || 0,
            mileage:      l?.mileage || 0,
            image_url:    l?.raw_data?.photos?.[0] || null,
            detail_url:   l?.detail_url,
            dealer:       l?.raw_data?.dealer?.name || null,
            first_seen_at: l?.first_seen_at,
          }
        }).filter((v: any) => v.price > 0)
        setComps(mapped)
      }
      setCompLoading(false)
    })()
  }, [selected?.id]) // eslint-disable-line

  // ── VIN search ────────────────────────────────────────────────────────────────
  const searchVIN = useCallback(async () => {
    const vin = vinInput.trim().toUpperCase()
    if (!vin) return
    setVinLoading(true)
    setVinError('')

    const { data, error } = await supabase
      .from('vehicles')
      .select(`
        id, vin, stock_number, year, make, model, trim, condition,
        drivetrain, fuel_type, transmission, engine,
        exterior_color, city_mpg, highway_mpg,
        vehicle_listings ( id, price, mileage, source_id, raw_data, detail_url, first_seen_at,
          dealers ( location )
        )
      `)
      .eq('vin', vin)
      .maybeSingle()

    if (data) {
      const listing        = (data as any).vehicle_listings?.[0]
      const price          = listing?.price   || 0
      const mileage        = listing?.mileage || 0
      const image_url      = listing?.raw_data?.photos?.[0] || null
      const dealerLocation = listing?.dealers?.location || null
      setSelected({
        ...(data as any),
        price, mileage, image_url,
        detail_url:      listing?.detail_url,
        dealer_location: dealerLocation,
        first_seen_at:   listing?.first_seen_at,
      })
      setVinError('')
    } else {
      setVinError(error?.message || 'VIN not found in database')
    }
    setVinLoading(false)
  }, [vinInput]) // eslint-disable-line

  // ── Map pin click ─────────────────────────────────────────────────────────────
  const handleMapSelect = useCallback((vehicle: any) => {
    setSelected(vehicle)
    setVinInput('')
    setVinError('')
  }, [])

  // ── Filter helpers ────────────────────────────────────────────────────────────
  const toggle = (arr: string[], set: (v: string[]) => void, val: string) =>
    set(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val])

  const handleReset = () => {
    setZipCode(''); setGeoState(null); setUserCoords(null); setRadius('National')
    setMakeFilter('All Makes'); setModelFilter('All Models')
    setYearFrom(''); setYearTo(''); setPriceMin(''); setPriceMax('')
    setMileageMax(200000); setConditions([]); setFuelTypes([]); setDrivetrains([])
    setVinInput(''); setSelected(null); setVinError('')
    fetchVehicles()
  }

  // Geocode a manually typed zip code → update userCoords for radius filtering
  const applyZipFilter = useCallback(async () => {
    const zip = zipCode.trim()
    if (!zip) {
      setUserCoords(null)
      fetchVehicles()
      return
    }
    if (/^\d{5}$/.test(zip)) {
      try {
        const res  = await fetch(`https://nominatim.openstreetmap.org/search?postalcode=${zip}&country=us&format=json&limit=1`)
        const json = await res.json()
        if (json?.[0]) {
          setUserCoords([parseFloat(json[0].lat), parseFloat(json[0].lon)])
        }
      } catch { /* ignore */ }
    }
    fetchVehicles()
  }, [zipCode, fetchVehicles])

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col lg:flex-row lg:h-[calc(100vh-64px)] lg:overflow-hidden bg-slate-50 text-slate-900 min-h-[calc(100vh-64px)]">

      {/* ══ Mobile filter backdrop ═══════════════════════════════════════════ */}
      {showFilters && (
        <div
          className="fixed inset-0 bg-black/50 lg:hidden"
          style={{ zIndex: 8000 }}
          onClick={() => setShowFilters(false)}
        />
      )}

      {/* ══ LEFT: Filters ══════════════════════════════════════════════════════ */}
      <aside className={cn(
        'fixed inset-y-0 left-0 w-80 max-w-[85vw] bg-white border-r border-slate-200 flex flex-col',
        'transition-transform duration-300 ease-in-out',
        'lg:relative lg:inset-auto lg:w-64 lg:shrink-0 lg:translate-x-0',
        showFilters ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
      )} style={{ zIndex: 8001 }}>
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
            <h2 className="font-bold text-sm">Market Filters</h2>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={handleReset} className="text-[10px] font-bold text-slate-400 hover:text-indigo-600 flex items-center gap-1 transition-colors">
              <RefreshCw className="w-3 h-3" /> Reset
            </button>
            <button onClick={() => setShowFilters(false)} className="lg:hidden p-1 text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">

          {/* Inventory status */}
          {myVehicleIds.size > 0 && (
            <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-xl">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0" />
                <p className="text-xs font-bold text-indigo-700">
                  {myVehicleIds.size} Your Vehicles
                </p>
              </div>
              <p className="text-[10px] text-indigo-400 mt-0.5 pl-4.5">Shown as purple pins on map</p>
            </div>
          )}

          {/* VIN Search */}
          <section>
            <p className="filter-label">Search by VIN</p>
            <div className="space-y-2">
              <div className="relative">
                <input
                  value={vinInput}
                  onChange={e => { setVinInput(e.target.value.toUpperCase()); setVinError('') }}
                  onKeyDown={e => e.key === 'Enter' && searchVIN()}
                  placeholder="Enter full VIN…"
                  maxLength={17}
                  className={cn(
                    'filter-input pr-8 font-mono tracking-wider uppercase',
                    vinError && 'border-red-300 focus:ring-red-200'
                  )}
                />
                {vinInput && (
                  <button onClick={() => { setVinInput(''); setVinError(''); setSelected(null) }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {vinError && <p className="text-[10px] text-red-500 font-medium">{vinError}</p>}
              <button
                onClick={searchVIN}
                disabled={!vinInput || vinLoading}
                className="w-full flex items-center justify-center gap-2 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold rounded-lg text-xs transition-all disabled:opacity-50 disabled:cursor-not-allowed border border-indigo-200"
              >
                {vinLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                {vinLoading ? 'Searching…' : 'Search VIN'}
              </button>
            </div>

            {/* Selected vehicle quick card */}
            {selected && (
              <div className="mt-3 p-3 bg-indigo-50 border border-indigo-200 rounded-xl relative">
                <button
                  onClick={() => setSelected(null)}
                  className="absolute top-2 right-2 p-0.5 text-indigo-300 hover:text-indigo-600 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
                {selected.image_url && (
                  <img src={selected.image_url} alt="" className="w-full h-20 object-cover rounded-lg mb-2 bg-slate-200" />
                )}
                <p className="text-xs font-black text-indigo-900 leading-snug pr-4">
                  {selected.year} {selected.make} {selected.model}
                </p>
                {selected.trim && <p className="text-[10px] text-indigo-400 mt-0.5">{selected.trim}</p>}
                <div className="flex items-center justify-between mt-2">
                  <span className="text-sm font-black text-indigo-600">
                    {selected.price ? `$${selected.price.toLocaleString()}` : '—'}
                  </span>
                  {selected.price && marketAvg > 0 && (
                    <span className={cn(
                      'text-[10px] font-bold px-2 py-0.5 rounded-full',
                      priceDiff <= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
                    )}>
                      {priceDiff > 0 ? '+' : ''}{priceDiff.toFixed(1)}% vs mkt
                    </span>
                  )}
                </div>
                {selected.detail_url && (
                  <a href={selected.detail_url} target="_blank" rel="noopener noreferrer"
                    className="mt-2 flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-800 transition-colors">
                    View Listing <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            )}
          </section>

          {/* Location */}
          <section>
            <p className="filter-label">Location</p>
            <div className="space-y-2">
              <input
                value={zipCode}
                onChange={e => {
                  const v = e.target.value
                  setZipCode(v)
                  setGeoState(null)
                  if (!v) setUserCoords(null) // clear coords → show all vehicles
                }}
                placeholder="Zip Code (auto-detected)"
                className="filter-input"
              />
              <div className="relative">
                <select value={radius} onChange={e => setRadius(e.target.value)} className="filter-select">
                  {RADII.map(r => <option key={r}>{r}</option>)}
                </select>
                <ChevronDown className="select-chevron" />
              </div>
            </div>
          </section>

          {/* Year */}
          <section>
            <p className="filter-label">Year Range</p>
            <div className="flex gap-2">
              <input value={yearFrom} onChange={e => setYearFrom(e.target.value)} placeholder="From" type="number" className="filter-input flex-1" />
              <input value={yearTo}   onChange={e => setYearTo(e.target.value)}   placeholder="To"   type="number" className="filter-input flex-1" />
            </div>
          </section>

          {/* Price */}
          <section>
            <p className="filter-label">Price Range</p>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">$</span>
                <input value={priceMin} onChange={e => setPriceMin(e.target.value)} placeholder="Min" type="number" className="filter-input pl-5" />
              </div>
              <div className="relative flex-1">
                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">$</span>
                <input value={priceMax} onChange={e => setPriceMax(e.target.value)} placeholder="Max" type="number" className="filter-input pl-5" />
              </div>
            </div>
          </section>

          {/* Make / Model */}
          <section>
            <p className="filter-label">Make / Model</p>
            <div className="space-y-2">
              <div className="relative">
                <select value={makeFilter} onChange={e => setMakeFilter(e.target.value)} className="filter-select">
                  <option>All Makes</option>
                  {makes.map(m => <option key={m}>{m}</option>)}
                </select>
                <ChevronDown className="select-chevron" />
              </div>
              <div className="relative">
                <select value={modelFilter} onChange={e => setModelFilter(e.target.value)} className="filter-select">
                  <option>All Models</option>
                  {models.map(m => <option key={m}>{m}</option>)}
                </select>
                <ChevronDown className="select-chevron" />
              </div>
            </div>
          </section>

          {/* Mileage */}
          <section>
            <p className="filter-label">Max Mileage</p>
            <input type="range" min="0" max="200000" step="5000" value={mileageMax}
              onChange={e => setMileageMax(+e.target.value)}
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-indigo-600" />
            <div className="flex justify-between text-[10px] text-slate-400 mt-1">
              <span>0</span>
              <span className="font-bold text-slate-700">{mileageMax.toLocaleString()} mi</span>
              <span>200k</span>
            </div>
          </section>

          {/* Condition */}
          <section>
            <p className="filter-label">Condition</p>
            <div className="flex flex-wrap gap-1.5">
              {CONDITIONS.map(c => (
                <Chip key={c} label={c.toUpperCase()} active={conditions.includes(c)} onClick={() => toggle(conditions, setConditions, c)} />
              ))}
            </div>
          </section>

          {/* Fuel */}
          <section>
            <p className="filter-label">Fuel Type</p>
            <div className="flex flex-wrap gap-1.5">
              {FUEL_TYPES.map(t => (
                <Chip key={t} label={t} active={fuelTypes.includes(t)} onClick={() => toggle(fuelTypes, setFuelTypes, t)} />
              ))}
            </div>
          </section>

          {/* Drivetrain */}
          <section>
            <p className="filter-label">Drivetrain</p>
            <div className="flex flex-wrap gap-1.5">
              {DRIVETRAINS.map(t => (
                <Chip key={t} label={t} active={drivetrains.includes(t)} onClick={() => toggle(drivetrains, setDrivetrains, t)} />
              ))}
            </div>
          </section>
        </div>

        {nearbyStates && displayVehicles.length === 0 && !loading && (
          <div className="mx-4 mb-2 p-2.5 bg-amber-50 border border-amber-200 rounded-xl text-[10px] font-semibold text-amber-700 text-center">
            No listings found within {radius} of your location
          </div>
        )}
        <div className="p-4 border-t border-slate-100">
          <button onClick={() => { applyZipFilter(); setShowFilters(false) }} disabled={loading}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold rounded-xl transition-all text-sm shadow-md shadow-indigo-200 flex items-center justify-center gap-2">
            {loading ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Updating…</> : 'Apply Filters'}
          </button>
        </div>
      </aside>

      {/* ══ CENTER: Map + Charts ═══════════════════════════════════════════════ */}
      <main className="flex-1 flex flex-col lg:overflow-hidden min-w-0">

        {/* Mobile top bar */}
        <div className="lg:hidden sticky top-0 z-20 bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-3 shrink-0">
          <button
            onClick={() => setShowFilters(true)}
            className="flex items-center gap-2 px-3 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-sm font-bold text-slate-700 transition-colors"
          >
            <Menu className="w-4 h-4" /> Filters
          </button>
          <span className="text-xs text-slate-400 font-medium">{displayVehicles.length} listings</span>
          {selected && (
            <button onClick={() => setSelected(null)} className="text-xs font-bold text-indigo-600 hover:text-indigo-800">
              Clear ×
            </button>
          )}
        </div>

        {/* Map */}
        <div className="shrink-0 h-64 sm:h-80 lg:h-[46%] relative" style={{ background: '#e8edf2' }}>
          <MarketMap
            vehicles={displayVehicles}
            marketAverage={marketAvg}
            myVehicleIds={myVehicleIds}
            selectedId={selected?.id}
            onSelect={handleMapSelect}
            userCoords={userCoords}
            radius={radius}
          />
        </div>

        {/* KPI strip + Charts */}
        <div className="flex-1 lg:overflow-y-auto bg-slate-50 lg:min-h-0">
          <div className="flex items-stretch gap-3 px-5 py-3 bg-white border-b border-slate-200 overflow-x-auto shrink-0 cb-stagger">
            {loading
              ? Array.from({ length: kpis.length }).map((_, i) => (
                  <div key={i} className="shrink-0 w-36 h-12 bg-slate-100 animate-pulse rounded-xl" />
                ))
              : kpis.map((k, i) => (
                  <div key={i} className="cb-slide-up shrink-0 px-4 py-2 bg-slate-50 hover:bg-indigo-50 rounded-xl border border-slate-200 hover:border-indigo-200 min-w-[148px] transition-all duration-200 cursor-default">
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{k.label}</p>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <span className="text-base font-black text-slate-900 leading-tight">{k.value}</span>
                      {k.trend === 'up'   && <ArrowUpRight   className="w-3 h-3 text-emerald-500 shrink-0" />}
                      {k.trend === 'down' && <ArrowDownRight className="w-3 h-3 text-red-500 shrink-0" />}
                    </div>
                    <p className="text-[9px] text-slate-400">{k.sub}</p>
                  </div>
                ))}
          </div>

          <div className="flex flex-col lg:flex-row gap-4 p-4 pb-0">
            {/* Chart 1: Dealer Price Comparison */}
            <div className="cb-fade-in flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 min-w-0 hover:shadow-md transition-shadow duration-200" style={{ animationDelay: '100ms' }}>
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    {selected ? `${selected.year} ${selected.make} ${selected.model} — Dealer Prices` : 'Dealer Price Comparison'}
                  </h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {selected && compChartData.length
                      ? `${compChartData.length} dealerships · price low → high`
                      : 'Select a vehicle on the map to compare dealer prices'}
                  </p>
                </div>
                {compLoading && <Loader2 className="w-4 h-4 animate-spin text-indigo-400 shrink-0" />}
              </div>

              {selected && compChartData.length ? (
                <>
                  <ResponsiveContainer width="100%" height={175}>
                    <BarChart data={compChartData} margin={{ top: 4, right: 10, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis
                        dataKey="label"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 8, fill: '#94a3b8', textAnchor: 'middle' }}
                        angle={0}
                        height={36}
                        interval={0}
                      />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} width={42} />
                      <Tooltip content={<CompTooltip />} cursor={{ fill: '#f8fafc', radius: 6 }} />
                      {myOwnPrice > 0 && (
                        <ReferenceLine y={myOwnPrice} stroke="#6366f1" strokeWidth={2} strokeDasharray="4 4"
                          label={{ value: 'My Price', position: 'insideTopRight', fontSize: 9, fill: '#6366f1', dx: -4 }} />
                      )}
                      {marketAvg > 0 && (
                        <ReferenceLine y={marketAvg} stroke="#94a3b8" strokeDasharray="3 6"
                          label={{ value: 'Avg', position: 'insideBottomRight', fontSize: 9, fill: '#94a3b8', dx: -4 }} />
                      )}
                      <Bar dataKey="price" radius={[4, 4, 0, 0]}
                        barSize={Math.max(4, Math.min(18, Math.floor(320 / compChartData.length)))}>
                        {compChartData.map((d, i) => (
                          <Cell key={i} fill={d.fill} fillOpacity={0.9} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="flex items-center gap-4 mt-1 text-[9px] font-medium text-slate-400">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-emerald-500 inline-block" /> Lowest</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-slate-300 inline-block" /> Market</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-red-500 inline-block" /> Highest</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-indigo-600 inline-block" /> Mine</span>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-44 text-slate-300">
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none">
                    <path d="M4 11L5.5 6.5H18.5L20 11M4 11V17H5.5M4 11H20M20 11V17H18.5M5.5 17V18.5M18.5 17V18.5M5.5 17H18.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
                    <circle cx="8" cy="15" r="1.2" fill="currentColor"/>
                    <circle cx="16" cy="15" r="1.2" fill="currentColor"/>
                  </svg>
                  <p className="text-xs font-semibold mt-3 text-slate-400">Click any map pin</p>
                  <p className="text-[10px] mt-0.5 text-slate-300">to see how dealers price this car</p>
                </div>
              )}
            </div>

            {/* Chart 2: Price vs Mileage Scatter */}
            <div className="cb-fade-in flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 min-w-0 hover:shadow-md transition-shadow duration-200" style={{ animationDelay: '180ms' }}>
              <div className="mb-3">
                <h3 className="font-bold text-sm text-slate-900">Price vs. Mileage</h3>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  {selected && comps.length
                    ? `${scatterData.length} ${selected.make} ${selected.model} ${selected.year}s — mileage vs ask price`
                    : `${scatterData.length} market listings — hover a dot for details`}
                </p>
              </div>
              {scatterData.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={180}>
                    <ScatterChart margin={{ top: 4, right: 10, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis
                        type="number" dataKey="x" name="Mileage"
                        axisLine={false} tickLine={false}
                        tick={{ fontSize: 9, fill: '#94a3b8' }}
                        tickFormatter={v => `${(v / 1000).toFixed(0)}k`}
                        label={{ value: 'Miles', position: 'insideBottomRight', fontSize: 9, fill: '#94a3b8', dy: -2, dx: -4 }}
                      />
                      <YAxis
                        type="number" dataKey="y" name="Price"
                        axisLine={false} tickLine={false}
                        tick={{ fontSize: 9, fill: '#94a3b8' }}
                        tickFormatter={v => `$${(v / 1000).toFixed(0)}k`}
                        width={40}
                      />
                      <ZAxis range={[28, 28]} />
                      <Tooltip content={<ScatterTooltip />} cursor={{ strokeDasharray: '3 3' }} />
                      {/* Market dots */}
                      <Scatter
                        data={scatterData.filter(d => !d.isOwn && !d.isSelected)}
                        fill="#cbd5e1"
                        fillOpacity={0.8}
                      />
                      {/* Own dots */}
                      <Scatter
                        data={scatterData.filter(d => d.isOwn && !d.isSelected)}
                        fill="#6366f1"
                        fillOpacity={0.9}
                      />
                      {/* Selected dot — rendered last so it sits on top */}
                      <Scatter
                        data={scatterData.filter(d => d.isSelected)}
                        fill="#6366f1"
                        fillOpacity={1}
                        shape={(props: any) => {
                          const { cx, cy } = props
                          return (
                            <g>
                              <circle cx={cx} cy={cy} r={9} fill="#6366f1" opacity={0.2} />
                              <circle cx={cx} cy={cy} r={6} fill="#6366f1" />
                            </g>
                          )
                        }}
                      />
                      {myOwnPrice > 0 && (
                        <ReferenceLine y={myOwnPrice} stroke="#6366f1" strokeWidth={1.5} strokeDasharray="4 4"
                          label={{ value: 'My Price', position: 'insideTopRight', fontSize: 9, fill: '#6366f1', dx: -4 }} />
                      )}
                      {marketAvg > 0 && (
                        <ReferenceLine y={marketAvg} stroke="#94a3b8" strokeDasharray="3 6"
                          label={{ value: 'Avg', position: 'insideBottomRight', fontSize: 9, fill: '#94a3b8', dx: -4 }} />
                      )}
                    </ScatterChart>
                  </ResponsiveContainer>
                  <div className="flex items-center gap-4 mt-2 text-[10px] font-medium text-slate-400">
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-slate-300 inline-block" /> Market</span>
                    <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block" /> Your listing</span>
                    {selected && <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-indigo-600 ring-2 ring-indigo-200 inline-block" /> Selected</span>}
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center h-44 text-slate-300">
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none">
                    <circle cx="8" cy="16" r="2.5" stroke="currentColor" strokeWidth="1.4"/>
                    <circle cx="14" cy="10" r="2.5" stroke="currentColor" strokeWidth="1.4"/>
                    <circle cx="19" cy="6" r="2.5" stroke="currentColor" strokeWidth="1.4"/>
                    <path d="M3 20h18M3 20V4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/>
                  </svg>
                  <p className="text-xs font-semibold mt-3 text-slate-400">No data to plot</p>
                  <p className="text-[10px] mt-0.5 text-slate-300">listings need both price and mileage</p>
                </div>
              )}
            </div>
          </div>

          <div className="pb-5" />
        </div>
      </main>

      {/* ══ RIGHT: Comparison or Market Insights ══════════════════════════════ */}
      {/* Mobile backdrop when panel open */}
      {selected && (
        <div
          className="fixed inset-0 bg-black/30 z-30 lg:hidden"
          onClick={() => setSelected(null)}
        />
      )}
      <aside className={cn(
        // Mobile: slide-up bottom sheet when a car is selected; hidden otherwise
        'fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 flex flex-col rounded-t-2xl shadow-2xl',
        'transition-transform duration-300 ease-in-out',
        'lg:relative lg:bottom-auto lg:left-auto lg:right-auto lg:z-auto lg:rounded-none lg:shadow-none',
        'lg:w-60 lg:shrink-0 lg:border-t-0 lg:border-l lg:translate-y-0',
        selected ? 'translate-y-0 max-h-[72vh] overflow-hidden' : 'translate-y-full lg:translate-y-0',
        !selected && 'lg:flex',
        selected ? 'flex' : 'hidden lg:flex',
      )}>
        {/* Mobile drag handle */}
        {selected && (
          <div className="lg:hidden flex justify-center pt-2.5 pb-1 shrink-0">
            <div className="w-10 h-1 rounded-full bg-slate-200" />
          </div>
        )}

        {selected ? (
          <ComparisonPanel
            vehicle={selected}
            comps={comps}
            isLoading={compLoading}
            isOwn={myVehicleIds.has(selected.id)}
            myVehicleIds={myVehicleIds}
            onClose={() => setSelected(null)}
          />
        ) : (
          <>
            <div className="px-4 py-3.5 border-b border-slate-100">
              <h2 className="font-bold text-sm">Market Insights</h2>
              <p className="text-[10px] text-slate-400 mt-0.5">Click any map pin to compare</p>
            </div>
            <MarketInsightsPanel
              vehicles={displayVehicles}
              marketAvg={marketAvg}
              allPrices={allPrices}
              myPrice={myPrice}
              comps={comps}
              makes={makes}
            />
          </>
        )}
      </aside>
    </div>
  )
}
