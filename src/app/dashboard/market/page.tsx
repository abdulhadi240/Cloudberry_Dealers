'use client'

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import dynamic from 'next/dynamic'
import {
  ChevronDown, ArrowUpRight, ArrowDownRight, Zap, Loader2,
  CheckCircle2, Activity, Search, Car, BarChart2, List,
  RefreshCw, SlidersHorizontal, TrendingUp, ExternalLink, X,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine,
} from 'recharts'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase'

const MarketMap = dynamic(() => import('@/components/market/MarketMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center text-xs text-slate-500"
      style={{ background: '#0d1117' }}>
      <Loader2 className="w-4 h-4 animate-spin mr-2 text-indigo-400" /> Loading Map…
    </div>
  ),
})

// ─── Constants ────────────────────────────────────────────────────────────────
const FUEL_TYPES  = ['Gasoline', 'Diesel', 'Hybrid', 'Electric']
const DRIVETRAINS = ['FWD', 'RWD', 'AWD', '4WD']
const CONDITIONS  = ['new', 'used', 'cpo']
const RADII       = ['25 mi', '50 mi', '100 mi', '200 mi', '500 mi', 'National']

const BAR_COLORS = [
  '#6366f1','#10b981','#f59e0b','#3b82f6','#8b5cf6','#ec4899','#14b8a6','#f97316',
]

// ─── Helpers ──────────────────────────────────────────────────────────────────
function buildPriceByYear(comps: any[]) {
  const map: Record<number, number[]> = {}
  for (const c of comps) {
    const yr = c.year
    const px = c.price
    if (!yr || !px) continue
    if (!map[yr]) map[yr] = []
    map[yr].push(px)
  }
  return Object.entries(map)
    .map(([year, prices]) => ({
      year: Number(year),
      avg: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
      count: prices.length,
    }))
    .sort((a, b) => a.year - b.year)
}

function buildDistribution(prices: number[], myPrice?: number) {
  if (!prices.length) return []
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const step = Math.ceil((max - min) / 14 / 1000) * 1000 || 2000
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max  / step) * step
  const bins: Record<number, number> = {}
  for (let p = lo; p <= hi; p += step) bins[p] = 0
  for (const px of prices) {
    const bucket = Math.floor(px / step) * step
    bins[bucket] = (bins[bucket] || 0) + 1
  }
  return Object.entries(bins).map(([bucket, count]) => ({
    range: `$${(Number(bucket) / 1000).toFixed(0)}k`,
    count,
    near: myPrice ? Math.abs(Number(bucket) - myPrice) < step : false,
  }))
}

// ─── Tooltip components ───────────────────────────────────────────────────────
function YearTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-slate-900 border border-slate-700 text-white px-3 py-2.5 rounded-xl shadow-2xl text-xs">
      <p className="font-bold text-sm">{d.year}</p>
      <p>Avg Price: <span className="text-emerald-400 font-bold">${d.avg?.toLocaleString()}</span></p>
      <p className="text-slate-400">{d.count} listing{d.count !== 1 ? 's' : ''}</p>
    </div>
  )
}

function DistTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-slate-900 border border-slate-700 text-white px-3 py-2 rounded-xl shadow-2xl text-xs">
      <p className="font-bold">{payload[0].payload.range}</p>
      <p>{payload[0].value} listing{payload[0].value !== 1 ? 's' : ''}</p>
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
        active
          ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
          : 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300'
      )}
    >
      {label}
    </button>
  )
}

function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex items-center gap-2.5 cursor-pointer select-none">
      <div
        onClick={onChange}
        className={cn(
          'w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-all',
          checked ? 'bg-indigo-600 border-indigo-600' : 'bg-white border-slate-300'
        )}
      >
        {checked && <CheckCircle2 className="w-3 h-3 text-white" />}
      </div>
      <span className="text-sm text-slate-700 capitalize">{label}</span>
    </label>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function MarketAnalysisPage() {
  const supabase = createClient()

  // ── Filter state ─────────────────────────────────────────────────────────────
  const [zipCode,     setZipCode]     = useState('')
  const [radius,      setRadius]      = useState('50 mi')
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

  // ── VIN search ───────────────────────────────────────────────────────────────
  const [vinInput,    setVinInput]    = useState('')
  const [vinLoading,  setVinLoading]  = useState(false)
  const [vinError,    setVinError]    = useState('')

  // ── Data state ───────────────────────────────────────────────────────────────
  const [loading,    setLoading]    = useState(true)
  const [vehicles,   setVehicles]   = useState<any[]>([])
  const [makes,      setMakes]      = useState<string[]>([])
  const [models,     setModels]     = useState<string[]>([])
  const [selected,   setSelected]   = useState<any>(null)
  const [comps,      setComps]      = useState<any[]>([])  // same make/model listings
  const [compLoading, setCompLoading] = useState(false)
  const [sortCol,    setSortCol]    = useState<'price'|'mileage'|'year'>('price')
  const [sortAsc,    setSortAsc]    = useState(true)
  const [showTable,  setShowTable]  = useState(false)

  // ── Derived ──────────────────────────────────────────────────────────────────
  const allPrices    = useMemo(() => vehicles.map(v => v.price).filter(Boolean), [vehicles])
  const marketAvg    = useMemo(() =>
    allPrices.length ? Math.round(allPrices.reduce((a, b) => a + b, 0) / allPrices.length) : 0,
    [allPrices]
  )
  const myPrice      = selected?.price || 0
  const priceDiff    = marketAvg ? (((myPrice - marketAvg) / marketAvg) * 100) : 0

  const priceByYear  = useMemo(() => buildPriceByYear(comps.length ? comps : vehicles), [comps, vehicles])
  const distribution = useMemo(() => buildDistribution(allPrices, myPrice), [allPrices, myPrice])

  const sortedComps  = useMemo(() => [...comps].sort((a, b) => {
    const v = sortAsc ? 1 : -1
    if (sortCol === 'price')   return (a.price   - b.price)   * v
    if (sortCol === 'mileage') return (a.mileage - b.mileage) * v
    return (a.year - b.year) * v
  }), [comps, sortCol, sortAsc])

  const kpis = useMemo(() => [
    { label: 'Avg Market Price', value: marketAvg ? `$${marketAvg.toLocaleString()}` : '—', trend: 'neutral' as const, sub: `${allPrices.length} listings` },
    { label: 'Selected Price',   value: myPrice   ? `$${myPrice.toLocaleString()}`   : '—', trend: priceDiff <= 0 ? 'up' as const : 'down' as const, sub: 'vs market avg' },
    { label: 'vs Market',        value: myPrice && marketAvg ? `${priceDiff > 0 ? '+' : ''}${priceDiff.toFixed(1)}%` : '—', trend: priceDiff <= 0 ? 'up' as const : 'down' as const, sub: 'price position' },
    { label: 'Competitor Count', value: comps.length ? comps.length.toString() : vehicles.length.toString(), trend: 'neutral' as const, sub: comps.length ? 'same make/model' : 'total listings' },
    { label: 'Price Range',      value: allPrices.length ? `$${Math.min(...allPrices).toLocaleString()} – $${Math.max(...allPrices).toLocaleString()}` : '—', trend: 'neutral' as const, sub: 'min to max' },
  ], [marketAvg, myPrice, priceDiff, allPrices, comps, vehicles])

  // ── Fetch all vehicles ────────────────────────────────────────────────────────
  const fetchVehicles = useCallback(async () => {
    setLoading(true)
    let query = supabase
      .from('vehicles')
      .select(`
        id, vin, stock_number, year, make, model, trim, condition,
        drivetrain, fuel_type, transmission, engine,
        exterior_color, city_mpg, highway_mpg,
        vehicle_listings ( price, mileage, source_id, raw_data, detail_url, listing_status )
      `)
      .limit(500)

    if (makeFilter  !== 'All Makes')  query = query.eq('make',  makeFilter)
    if (modelFilter !== 'All Models') query = query.eq('model', modelFilter)
    if (yearFrom)   query = query.gte('year', parseInt(yearFrom))
    if (yearTo)     query = query.lte('year', parseInt(yearTo))
    if (conditions.length)  query = query.in('condition',  conditions)
    if (fuelTypes.length)   query = query.in('fuel_type',  fuelTypes)
    if (drivetrains.length) query = query.in('drivetrain', drivetrains)

    const { data } = await query

    if (data) {
      const mapped = data
        .map((v: any) => {
          const listing = v.vehicle_listings?.[0]
          const price   = listing?.price   || 0
          const mileage = listing?.mileage || 0
          if (priceMin && price < parseInt(priceMin)) return null
          if (priceMax && price > parseInt(priceMax)) return null
          if (mileage > mileageMax) return null
          const photo = listing?.raw_data?.photos?.[0] || null
          return { ...v, price, mileage, image_url: photo, detail_url: listing?.detail_url }
        })
        .filter(Boolean)

      setVehicles(mapped)
      const uniqueMakes = [...new Set(mapped.map((v: any) => v.make).filter(Boolean))].sort() as string[]
      setMakes(uniqueMakes)
    }
    setLoading(false)
  }, [makeFilter, modelFilter, yearFrom, yearTo, conditions, fuelTypes, drivetrains, priceMin, priceMax, mileageMax]) // eslint-disable-line

  useEffect(() => { fetchVehicles() }, []) // initial load only

  // Update model list when make changes
  useEffect(() => {
    if (makeFilter !== 'All Makes') {
      const ms = [...new Set(vehicles.filter(v => v.make === makeFilter).map(v => v.model).filter(Boolean))].sort() as string[]
      setModels(ms)
    } else {
      setModels([])
    }
    setModelFilter('All Models')
  }, [makeFilter, vehicles])

  // Fetch competitors when a vehicle is selected
  useEffect(() => {
    if (!selected) { setComps([]); return }
    ;(async () => {
      setCompLoading(true)
      const { data } = await supabase
        .from('vehicles')
        .select(`
          id, vin, year, make, model, trim, condition, drivetrain, fuel_type, exterior_color,
          vehicle_listings ( price, mileage, raw_data, detail_url )
        `)
        .eq('make',  selected.make)
        .eq('model', selected.model)
        .neq('id',   selected.id)
        .limit(200)

      if (data) {
        const mapped = data.map((v: any) => {
          const l = v.vehicle_listings?.[0]
          return {
            ...v,
            price:      l?.price   || 0,
            mileage:    l?.mileage || 0,
            image_url:  l?.raw_data?.photos?.[0] || null,
            detail_url: l?.detail_url,
            dealer:     l?.raw_data?.dealer?.name || null,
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
        vehicle_listings ( price, mileage, source_id, raw_data, detail_url )
      `)
      .eq('vin', vin)
      .maybeSingle()

    if (data) {
      const listing   = data.vehicle_listings?.[0]
      const price     = listing?.price   || 0
      const mileage   = listing?.mileage || 0
      const image_url = listing?.raw_data?.photos?.[0] || null
      setSelected({ ...data, price, mileage, image_url, detail_url: listing?.detail_url })
      setVinError('')
    } else {
      setVinError('VIN not found in database')
    }
    setVinLoading(false)
  }, [vinInput]) // eslint-disable-line

  // ── Filter helpers ────────────────────────────────────────────────────────────
  const toggle = (arr: string[], set: (v: string[]) => void, val: string) =>
    set(arr.includes(val) ? arr.filter(x => x !== val) : [...arr, val])

  const handleReset = () => {
    setZipCode(''); setRadius('50 mi'); setMakeFilter('All Makes'); setModelFilter('All Models')
    setYearFrom(''); setYearTo(''); setPriceMin(''); setPriceMax('')
    setMileageMax(200000); setConditions([]); setFuelTypes([]); setDrivetrains([])
    setVinInput(''); setSelected(null); setVinError('')
    fetchVehicles()
  }

  const handleSort = (col: typeof sortCol) => {
    if (sortCol === col) setSortAsc(a => !a)
    else { setSortCol(col); setSortAsc(true) }
  }

  // ── Render ────────────────────────────────────────────────────────────────────
  return (
    <div className="flex h-[calc(100vh-64px)] overflow-hidden bg-slate-50 text-slate-900">

      {/* ══ LEFT: Filters ══════════════════════════════════════════════════════ */}
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col shrink-0">
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
            <h2 className="font-bold text-sm">Market Filters</h2>
          </div>
          <button onClick={handleReset}
            className="text-[10px] font-bold text-slate-400 hover:text-indigo-600 flex items-center gap-1 transition-colors">
            <RefreshCw className="w-3 h-3" /> Reset
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">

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

            {/* Selected vehicle card */}
            {selected && (
              <div className="mt-3 p-3 bg-indigo-50 border border-indigo-200 rounded-xl">
                {selected.image_url && (
                  <img src={selected.image_url} alt="" className="w-full h-20 object-cover rounded-lg mb-2 bg-slate-200" />
                )}
                <p className="text-xs font-black text-indigo-900 leading-snug">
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
                <div className="mt-1.5 space-y-0.5 text-[10px] text-indigo-500">
                  {selected.mileage > 0  && <div>{selected.mileage.toLocaleString()} mi</div>}
                  {selected.drivetrain   && <div>{selected.drivetrain} · {selected.fuel_type}</div>}
                  {selected.exterior_color && <div>{selected.exterior_color}</div>}
                  <div className="font-mono text-[9px] text-indigo-300 mt-1 break-all">{selected.vin}</div>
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
              <input value={zipCode} onChange={e => setZipCode(e.target.value)} placeholder="Zip Code" className="filter-input" />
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

        <div className="p-4 border-t border-slate-100">
          <button onClick={fetchVehicles}
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all text-sm shadow-md shadow-indigo-200">
            Apply Filters
          </button>
        </div>
      </aside>

      {/* ══ CENTER: Map + Charts ═══════════════════════════════════════════════ */}
      <main className="flex-1 flex flex-col overflow-hidden min-w-0">

        {/* Map — top section */}
        <div className="shrink-0 h-[46%] relative" style={{ background: '#0d1117' }}>
          <MarketMap vehicles={vehicles} marketAverage={marketAvg} selectedVin={selected?.vin} />
        </div>

        {/* Bottom section — KPIs + Charts + Table */}
        <div className="flex-1 overflow-y-auto bg-slate-50 min-h-0">

          {/* KPI strip */}
          <div className="flex items-stretch gap-3 px-5 py-3 bg-white border-b border-slate-200 overflow-x-auto shrink-0">
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="shrink-0 w-36 h-12 bg-slate-100 animate-pulse rounded-xl" />
                ))
              : kpis.map((k, i) => (
                  <div key={i} className="shrink-0 px-4 py-2 bg-slate-50 rounded-xl border border-slate-200 min-w-[148px]">
                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{k.label}</p>
                    <div className="flex items-baseline gap-1 mt-0.5">
                      <span className="text-base font-black text-slate-900 leading-tight">{k.value}</span>
                      {k.trend === 'up'   && <ArrowUpRight   className="w-3 h-3 text-emerald-500 shrink-0" />}
                      {k.trend === 'down' && <ArrowDownRight  className="w-3 h-3 text-red-500 shrink-0" />}
                    </div>
                    <p className="text-[9px] text-slate-400">{k.sub}</p>
                  </div>
                ))}
          </div>

          {/* Charts row — always visible */}
          <div className="flex gap-4 p-5 pb-0">

            {/* Chart 1: Avg Price by Year */}
            <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 min-w-0">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-bold text-sm text-slate-900">
                    {selected ? `${selected.make} ${selected.model} — Price by Year` : 'Market Avg Price by Year'}
                  </h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {comps.length
                      ? `${comps.length} comparable listings from database`
                      : `${vehicles.length} total listings from database`}
                  </p>
                </div>
                {compLoading && <Loader2 className="w-4 h-4 animate-spin text-indigo-400 shrink-0" />}
              </div>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={priceByYear} margin={{ top: 4, right: 10, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="year" axisLine={false} tickLine={false}
                    tick={{ fontSize: 10, fontWeight: 600, fill: '#64748b' }} dy={6} />
                  <YAxis axisLine={false} tickLine={false}
                    tick={{ fontSize: 10, fill: '#94a3b8' }}
                    tickFormatter={v => `$${(v / 1000).toFixed(0)}k`} width={42} />
                  <Tooltip content={<YearTooltip />} cursor={{ fill: '#f8fafc', radius: 6 }} />
                  {myPrice > 0 && (
                    <ReferenceLine y={myPrice} stroke="#6366f1" strokeDasharray="4 4"
                      label={{ value: 'My Price', position: 'insideTopRight', fontSize: 9, fill: '#6366f1', dx: -4 }} />
                  )}
                  {marketAvg > 0 && (
                    <ReferenceLine y={marketAvg} stroke="#94a3b8" strokeDasharray="3 6"
                      label={{ value: 'Mkt Avg', position: 'insideBottomRight', fontSize: 9, fill: '#94a3b8', dx: -4 }} />
                  )}
                  <Bar dataKey="avg" radius={[7, 7, 0, 0]} barSize={32}>
                    {priceByYear.map((_, i) => (
                      <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} fillOpacity={0.85} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Chart 2: Price Distribution */}
            <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 min-w-0">
              <div className="mb-3">
                <h3 className="font-bold text-sm text-slate-900">Price Distribution</h3>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Listing count per price bracket — indigo marks selected vehicle
                </p>
              </div>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={distribution} margin={{ top: 4, right: 10, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="range" axisLine={false} tickLine={false}
                    tick={{ fontSize: 9, fill: '#94a3b8' }} dy={6} interval={2} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} width={28} />
                  <Tooltip content={<DistTooltip />} cursor={{ fill: '#f8fafc', radius: 6 }} />
                  <Bar dataKey="count" radius={[5, 5, 0, 0]} barSize={18}>
                    {distribution.map((d, i) => (
                      <Cell key={i} fill={d.near ? '#6366f1' : '#e2e8f0'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
              <div className="flex items-center gap-5 mt-2 text-[10px] font-medium text-slate-500">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-indigo-600 inline-block" /> Selected vehicle
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-slate-200 inline-block" /> Market
                </span>
              </div>
            </div>
          </div>

          {/* Competitor table toggle */}
          <div className="px-5 pt-4 pb-1 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                {selected ? `${selected.make} ${selected.model} Competitors` : 'Market Listings'}
              </h3>
              <p className="text-[10px] text-slate-400 mt-0.5">
                {sortedComps.length} listings from database
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-slate-400">Sort:</span>
              {(['price', 'mileage', 'year'] as const).map(col => (
                <button key={col} onClick={() => handleSort(col)}
                  className={cn(
                    'text-[10px] font-bold px-2.5 py-1.5 rounded-lg capitalize transition-all',
                    sortCol === col ? 'bg-indigo-600 text-white' : 'bg-white text-slate-500 border border-slate-200 hover:bg-slate-50'
                  )}>
                  {col} {sortCol === col ? (sortAsc ? '↑' : '↓') : ''}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <div className="mx-5 mb-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {compLoading ? (
              <div className="flex items-center justify-center py-12 text-slate-400 text-sm gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading comparable listings…
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      {['Year', 'Vehicle', 'Condition', 'Price', 'Mileage', 'Drivetrain', 'Color', 'vs Market', 'Listing'].map(h => (
                        <th key={h} className="px-4 py-2.5 text-left text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(sortedComps.length ? sortedComps : vehicles.slice(0, 50)).map((v: any, i: number) => {
                      const delta    = marketAvg ? v.price - marketAvg : 0
                      const deltaPct = marketAvg ? ((delta / marketAvg) * 100).toFixed(1) : null
                      return (
                        <tr key={v.id} className={cn(
                          'border-b border-slate-50 hover:bg-indigo-50/20 transition-colors',
                          i % 2 === 1 && 'bg-slate-50/30'
                        )}>
                          <td className="px-4 py-3 font-bold text-slate-700">{v.year}</td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="font-bold text-slate-900">{v.make} {v.model}</span>
                            {v.trim && <span className="text-slate-400 ml-1 font-normal">{v.trim}</span>}
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn('px-2 py-0.5 rounded-full text-[10px] font-bold capitalize',
                              v.condition === 'cpo'  ? 'bg-blue-50 text-blue-600'
                              : v.condition === 'new' ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-500'
                            )}>
                              {v.condition?.toUpperCase() || '—'}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-900">
                            {v.price ? `$${v.price.toLocaleString()}` : '—'}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {v.mileage ? v.mileage.toLocaleString() : '—'}
                          </td>
                          <td className="px-4 py-3 text-slate-500">{v.drivetrain || '—'}</td>
                          <td className="px-4 py-3 text-slate-500">{v.exterior_color || '—'}</td>
                          <td className="px-4 py-3">
                            {deltaPct && (
                              <span className={cn('flex items-center gap-0.5 text-[10px] font-bold',
                                delta > 0 ? 'text-red-500' : 'text-emerald-600')}>
                                {delta > 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                                {delta > 0 ? '+' : ''}{deltaPct}%
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {v.detail_url && (
                              <a href={v.detail_url} target="_blank" rel="noopener noreferrer"
                                className="text-indigo-500 hover:text-indigo-700 transition-colors">
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* ══ RIGHT: Trends & Insights ══════════════════════════════════════════ */}
      <aside className="w-60 shrink-0 bg-white border-l border-slate-200 flex flex-col overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-100">
          <h2 className="font-bold text-sm">Market Insights</h2>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">

          {/* Segment trends */}
          <div className="p-3.5 bg-indigo-50 rounded-xl border border-indigo-100">
            <h4 className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider mb-2.5 flex items-center gap-1.5">
              <Zap className="w-3 h-3" /> Segment Trends
            </h4>
            <div className="space-y-2.5">
              {[
                { label: 'SUVs / Crossovers', value: '+15.2%', up: true  },
                { label: 'Sedans',             value:  '-3.8%', up: false },
                { label: 'Trucks',             value:  '+8.5%', up: true  },
                { label: 'Electric (EV)',       value: '+22.1%', up: true  },
                { label: 'Hybrids',            value: '+11.4%', up: true  },
              ].map(({ label, value, up }) => (
                <div key={label} className="flex justify-between items-center">
                  <span className="text-xs text-slate-600 font-medium">{label}</span>
                  <span className={cn('text-xs font-bold flex items-center gap-0.5', up ? 'text-emerald-600' : 'text-red-500')}>
                    {up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Velocity */}
          <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold">Price-to-Market Velocity</h4>
              <Activity className="w-3.5 h-3.5 text-indigo-600" />
            </div>
            <div className="flex items-baseline justify-between mb-2">
              <span className="text-2xl font-black text-slate-900">94.2%</span>
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider">High</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden mb-1">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-indigo-500" style={{ width: '94.2%' }} />
            </div>
            <p className="text-[10px] text-slate-400">Selling 12% faster than avg</p>
          </div>

          {/* Price band — live from DB */}
          <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-sm">
            <h4 className="text-xs font-bold mb-2.5">Market Price Band</h4>
            {marketAvg > 0 ? (
              <div className="space-y-2">
                {[
                  { label: 'Market High', value: allPrices.length ? Math.max(...allPrices) : 0, cls: 'text-red-500' },
                  { label: 'Market Avg',  value: marketAvg,                                     cls: 'text-amber-500' },
                  { label: 'Market Low',  value: allPrices.length ? Math.min(...allPrices) : 0, cls: 'text-emerald-600' },
                ].map(({ label, value, cls }) => (
                  <div key={label} className="flex justify-between items-center">
                    <span className="text-[10px] text-slate-400 font-semibold">{label}</span>
                    <span className={cn('text-xs font-bold', cls)}>${value.toLocaleString()}</span>
                  </div>
                ))}
                {myPrice > 0 && (
                  <div className="pt-2 mt-1 border-t border-slate-100 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-indigo-600">My Price</span>
                    <span className="text-xs font-bold text-indigo-600">${myPrice.toLocaleString()}</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-400">Loading…</p>
            )}
          </div>

          {/* Make breakdown — live */}
          <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-sm">
            <h4 className="text-xs font-bold mb-2.5">Top Makes in Market</h4>
            {(() => {
              const counts: Record<string, number> = {}
              for (const v of vehicles) if (v.make) counts[v.make] = (counts[v.make] || 0) + 1
              const total = vehicles.length || 1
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
                        backgroundColor: BAR_COLORS[i % BAR_COLORS.length] + 'cc'
                      }} />
                    </div>
                  </div>
                ))
            })()}
          </div>

          {/* Days on Market */}
          <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-sm">
            <h4 className="text-xs font-bold mb-2.5">Days on Market</h4>
            {[
              { label: '0–14 days',  pct: 34, cls: 'bg-emerald-400' },
              { label: '15–30 days', pct: 28, cls: 'bg-indigo-400'  },
              { label: '31–60 days', pct: 22, cls: 'bg-amber-400'   },
              { label: '60+ days',   pct: 16, cls: 'bg-red-400'     },
            ].map(({ label, pct, cls }) => (
              <div key={label} className="flex items-center gap-2 mb-2">
                <span className="text-[10px] text-slate-500 w-20 shrink-0">{label}</span>
                <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                  <div className={cn('h-full rounded-full', cls)} style={{ width: `${pct}%` }} />
                </div>
                <span className="text-[10px] font-bold text-slate-600 w-6 text-right">{pct}%</span>
              </div>
            ))}
          </div>

          {/* Market supply */}
          <div className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-sm">
            <h4 className="text-xs font-bold mb-2.5 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-indigo-600" /> Market Supply
            </h4>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Total DB',     value: vehicles.length.toLocaleString() },
                { label: 'With Price',   value: allPrices.length.toLocaleString() },
                { label: 'Makes',        value: makes.length.toString() },
                { label: 'Comparables', value: comps.length.toString() },
              ].map(({ label, value }) => (
                <div key={label} className="bg-slate-50 rounded-lg p-2">
                  <p className="text-[9px] text-slate-400 font-medium leading-tight">{label}</p>
                  <p className="text-sm font-black text-slate-900 mt-0.5">{value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>
    </div>
  )
}
