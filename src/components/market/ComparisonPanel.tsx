'use client'

import React, { useState, useMemo } from 'react'
import Link from 'next/link'
import {
  X, TrendingUp, TrendingDown, Minus, Loader2, ExternalLink,
  Car, Maximize2, ChevronUp, ChevronDown,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine,
} from 'recharts'
import { cn } from '@/lib/utils'
import { createPortal } from 'react-dom'

export interface CompVehicle {
  id: string
  year: number
  make: string
  model: string
  trim?: string
  condition?: string
  price: number
  mileage: number
  image_url?: string
  detail_url?: string
  dealer?: string
  first_seen_at?: string
  vin?: string
  exterior_color?: string
  drivetrain?: string
  fuel_type?: string
}

interface ComparisonPanelProps {
  vehicle: CompVehicle
  comps: CompVehicle[]
  isLoading: boolean
  isOwn: boolean
  myVehicleIds: Set<string>
  onClose: () => void
}

function SpecRow({ label, value }: { label: string; value?: string | number | null }) {
  if (!value) return null
  return (
    <div className="flex justify-between items-center py-1.5 border-b border-slate-50 last:border-0">
      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{label}</span>
      <span className="text-[11px] font-semibold text-slate-700 text-right max-w-[58%] truncate">{value}</span>
    </div>
  )
}

function ModalTooltip({ active, payload }: any) {
  if (!active || !payload?.length) return null
  const d = payload[0].payload
  return (
    <div className="bg-slate-900 border border-slate-700 text-white px-3 py-2.5 rounded-xl shadow-2xl text-xs">
      <p className="font-bold text-slate-200 mb-1 max-w-[180px]">{d.fullLabel}</p>
      <p>Price: <span className="text-indigo-400 font-bold">${d.price?.toLocaleString()}</span></p>
      {d.mileage > 0 && <p className="text-slate-400">{d.mileage?.toLocaleString()} mi</p>}
      {d.color && <p className="text-slate-400">{d.color}</p>}
    </div>
  )
}

// ── Expanded full-screen comparison modal ─────────────────────────────────────
function ComparisonModal({
  vehicle,
  allRows,
  myOwnPrice,
  marketAvg,
  myVehicleIds,
  onClose,
}: {
  vehicle: CompVehicle
  allRows: CompVehicle[]
  myOwnPrice: number
  marketAvg: number
  myVehicleIds: Set<string>
  onClose: () => void
}) {
  const [sortKey, setSortKey]   = useState<'price' | 'mileage'>('price')
  const [sortAsc, setSortAsc]   = useState(true)

  const chartData = useMemo(() => {
    const rows = allRows.filter(r => r.price > 0)
    const hasSelected = rows.some(r => r.id === vehicle.id)
    // Always include the selected vehicle so "My Listing" bar is visible
    const ownEntry = vehicle.price > 0 ? { ...vehicle, dealer: 'My Listing', _ownEntry: true } : null
    const full = hasSelected ? rows : (ownEntry ? [ownEntry, ...rows] : rows)
    const sorted = full.sort((a, b) => a.price - b.price)
    const marketPrices = sorted.filter((r: any) => !myVehicleIds.has(r.id) && !r._ownEntry).map(r => r.price)
    const minP = marketPrices.length ? Math.min(...marketPrices) : -1
    const maxP = marketPrices.length ? Math.max(...marketPrices) : -1
    return sorted.map((r: any) => {
      const isOwn = myVehicleIds.has(r.id) || r._ownEntry
      const fill  = isOwn                ? '#6366f1'
                  : r.price === minP && minP !== maxP ? '#10b981'
                  : r.price === maxP     ? '#ef4444'
                  : '#cbd5e1'
      const displayName = r.dealer || r.id.slice(0, 8)
      return {
        label:      displayName.slice(0, 14),
        fullLabel:  displayName,
        price:      r.price,
        mileage:    r.mileage,
        color:      r.exterior_color,
        isOwn,
        isSelected: r.id === vehicle.id,
        fill,
      }
    })
  }, [allRows, vehicle, myVehicleIds])

  const sorted = useMemo(() => {
    const rows = allRows.filter(r => r.price > 0)
    return [...rows].sort((a, b) =>
      sortAsc
        ? (a[sortKey] || 0) - (b[sortKey] || 0)
        : (b[sortKey] || 0) - (a[sortKey] || 0)
    )
  }, [allRows, sortKey, sortAsc])

  const prices   = allRows.map(r => r.price).filter(Boolean)
  const minPrice = prices.length ? Math.min(...prices) : 0
  const maxPrice = prices.length ? Math.max(...prices) : 0

  const toggleSort = (key: 'price' | 'mileage') => {
    if (sortKey === key) setSortAsc(v => !v)
    else { setSortKey(key); setSortAsc(true) }
  }

  const SortIcon = ({ k }: { k: 'price' | 'mileage' }) => (
    sortKey === k
      ? (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)
      : <ChevronUp className="w-3 h-3 opacity-30" />
  )

  const modal = (
    <div className="fixed inset-0 flex items-center justify-center p-4" style={{ zIndex: 9999, background: 'rgba(15,23,42,0.75)', backdropFilter: 'blur(4px)' }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden">

        {/* Modal header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <div>
            <h2 className="font-black text-slate-900 text-lg">
              {vehicle.year} {vehicle.make} {vehicle.model} — Market Comparison
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{allRows.length} comparable listing{allRows.length !== 1 ? 's' : ''} found</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* KPI row */}
          <div className="grid grid-cols-4 gap-4 px-6 py-4 bg-slate-50 border-b border-slate-100">
            {[
              { label: 'Listings',   value: allRows.length.toString(),                                       sub: 'comparable' },
              { label: 'Min Price',  value: minPrice ? `$${minPrice.toLocaleString()}` : '—',               sub: 'lowest ask' },
              { label: 'Avg Price',  value: marketAvg ? `$${marketAvg.toLocaleString()}` : '—',             sub: 'market avg' },
              { label: 'Max Price',  value: maxPrice ? `$${maxPrice.toLocaleString()}` : '—',               sub: 'highest ask' },
            ].map(({ label, value, sub }) => (
              <div key={label} className="bg-white rounded-xl p-3 border border-slate-200">
                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">{label}</p>
                <p className="text-xl font-black text-slate-900 mt-0.5">{value}</p>
                <p className="text-[10px] text-slate-400">{sub}</p>
              </div>
            ))}
          </div>

          {/* Chart */}
          <div className="px-6 py-5 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-700 mb-1">Price by Dealer</h3>
            <div className="flex items-center gap-4 mb-3 text-[10px] font-medium text-slate-400">
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block" /> Lowest price</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-slate-300 inline-block" /> Market</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-red-500 inline-block" /> Highest price</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-indigo-500 inline-block" /> Your listing</span>
            </div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={chartData} margin={{ top: 4, right: 16, bottom: 0, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 9, fill: '#94a3b8', textAnchor: 'middle' }}
                  angle={0}
                  height={32}
                  interval={0}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fontSize: 10, fill: '#94a3b8' }}
                  tickFormatter={v => `$${(v / 1000).toFixed(0)}k`}
                  width={46}
                />
                <Tooltip content={<ModalTooltip />} cursor={{ fill: '#f8fafc', radius: 6 }} />
                {myOwnPrice > 0 && (
                  <ReferenceLine y={myOwnPrice} stroke="#6366f1" strokeWidth={2} strokeDasharray="4 4"
                    label={{ value: 'My Price', position: 'insideTopRight', fontSize: 9, fill: '#6366f1', dx: -4 }} />
                )}
                {marketAvg > 0 && (
                  <ReferenceLine y={marketAvg} stroke="#94a3b8" strokeDasharray="3 6"
                    label={{ value: 'Avg', position: 'insideBottomRight', fontSize: 9, fill: '#94a3b8', dx: -4 }} />
                )}
                <Bar dataKey="price" radius={[4, 4, 0, 0]} barSize={Math.max(6, Math.min(24, Math.floor(600 / (chartData.length || 1))))}>
                  {chartData.map((d, i) => (
                    <Cell key={i} fill={d.fill} fillOpacity={0.9} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Table */}
          <div className="px-6 py-4">
            <h3 className="text-sm font-bold text-slate-700 mb-3">All Comparable Listings</h3>
            <div className="rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="text-left px-4 py-2.5 text-[9px] font-bold text-slate-400 uppercase tracking-wider">Dealer</th>
                    <th
                      className="text-right px-4 py-2.5 text-[9px] font-bold text-slate-400 uppercase tracking-wider cursor-pointer hover:text-indigo-600 select-none"
                      onClick={() => toggleSort('price')}
                    >
                      <span className="flex items-center justify-end gap-1">Price <SortIcon k="price" /></span>
                    </th>
                    <th
                      className="text-right px-4 py-2.5 text-[9px] font-bold text-slate-400 uppercase tracking-wider cursor-pointer hover:text-indigo-600 select-none"
                      onClick={() => toggleSort('mileage')}
                    >
                      <span className="flex items-center justify-end gap-1">Mileage <SortIcon k="mileage" /></span>
                    </th>
                    <th className="text-left px-4 py-2.5 text-[9px] font-bold text-slate-400 uppercase tracking-wider">Color</th>
                    <th className="text-left px-4 py-2.5 text-[9px] font-bold text-slate-400 uppercase tracking-wider">Condition</th>
                    <th className="text-right px-4 py-2.5 text-[9px] font-bold text-slate-400 uppercase tracking-wider">vs Mine</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((c, i) => {
                    const isCompOwn = myVehicleIds.has(c.id)
                    const diff = vehicle.price > 0 ? ((c.price - vehicle.price) / vehicle.price) * 100 : null
                    const diffColor = diff == null ? '' : diff < -2 ? 'text-emerald-600' : diff > 2 ? 'text-red-500' : 'text-amber-500'
                    return (
                      <tr key={c.id ?? i} className={cn('border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors', isCompOwn && 'bg-indigo-50/40')}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            {isCompOwn && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />}
                            <span className="font-semibold text-slate-700 truncate max-w-[160px]">{c.dealer || '—'}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-black text-slate-900">${c.price.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right text-slate-500">{c.mileage > 0 ? `${c.mileage.toLocaleString()} mi` : '—'}</td>
                        <td className="px-4 py-3 text-slate-500">{c.exterior_color || '—'}</td>
                        <td className="px-4 py-3">
                          <span className={cn('px-1.5 py-0.5 rounded text-[9px] font-bold uppercase',
                            c.condition === 'new' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                          )}>
                            {c.condition || 'used'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {diff != null
                            ? <span className={cn('font-bold', diffColor)}>{diff > 0 ? '+' : ''}{diff.toFixed(1)}%</span>
                            : <span className="text-slate-300">—</span>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link href={`/dashboard/inventory/${c.id}`} className="text-indigo-600 hover:text-indigo-800 font-semibold text-[10px]">
                            View
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  )

  if (typeof document === 'undefined') return null
  return createPortal(modal, document.body)
}

// ── Main panel ────────────────────────────────────────────────────────────────
export default function ComparisonPanel({ vehicle, comps, isLoading, isOwn, myVehicleIds, onClose }: ComparisonPanelProps) {
  const [expanded, setExpanded] = useState(false)

  const priced = comps.filter(c => c.price > 0)

  const marketAvg = priced.length
    ? Math.round(priced.reduce((s, c) => s + c.price, 0) / priced.length)
    : 0

  const myOwnPrice = isOwn ? vehicle.price : 0

  const priceDiff = marketAvg && vehicle.price
    ? ((vehicle.price - marketAvg) / marketAvg) * 100
    : 0

  const priceColor =
    priceDiff < -5 ? 'text-emerald-600' :
    priceDiff >  5 ? 'text-red-500'     : 'text-amber-500'

  const barColor =
    priceDiff < -5 ? 'bg-emerald-500' :
    priceDiff >  5 ? 'bg-red-500'     : 'bg-amber-400'

  const priceLabel =
    priceDiff < -5 ? 'Under Market' :
    priceDiff >  5 ? 'Over Market'  : 'At Market'

  const PriceIcon =
    priceDiff < -5 ? TrendingDown :
    priceDiff >  5 ? TrendingUp   : Minus

  const barPct = Math.min(100, Math.max(5, 50 + priceDiff * 3))

  return (
    <>
      <div className="flex flex-col h-full">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-slate-100 flex items-start justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 mb-0.5">
              {isOwn && <span className="inline-block w-2 h-2 rounded-full bg-indigo-500 shrink-0" />}
              <p className={cn('text-[10px] font-bold uppercase tracking-wider', isOwn ? 'text-indigo-600' : 'text-slate-500')}>
                {isOwn ? 'Your Vehicle' : 'Market Vehicle'}
              </p>
            </div>
            <p className="font-black text-slate-900 text-sm leading-tight truncate">
              {vehicle.year} {vehicle.make} {vehicle.model}
            </p>
            {vehicle.trim && <p className="text-[10px] text-slate-400 truncate">{vehicle.trim}</p>}
          </div>
          <button onClick={onClose} className="shrink-0 p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto min-h-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />
            </div>
          ) : (
            <>
              {/* Image */}
              {vehicle.image_url ? (
                <img src={vehicle.image_url} alt="" className="w-full h-32 object-cover bg-slate-100" />
              ) : (
                <div className="w-full h-32 bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center">
                  <Car className="w-8 h-8 text-slate-300" />
                </div>
              )}

              {/* Price + position gauge */}
              <div className="p-4 border-b border-slate-100">
                <div className="flex items-baseline justify-between mb-2">
                  <span className="text-2xl font-black text-slate-900">
                    {vehicle.price ? `$${vehicle.price.toLocaleString()}` : '—'}
                  </span>
                  {marketAvg > 0 && vehicle.price > 0 && (
                    <span className={cn('flex items-center gap-0.5 text-xs font-bold', priceColor)}>
                      <PriceIcon className="w-3 h-3" />
                      {Math.abs(priceDiff).toFixed(1)}%
                    </span>
                  )}
                </div>
                {marketAvg > 0 && vehicle.price > 0 && (
                  <>
                    <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden mb-1">
                      <div className={cn('h-full rounded-full transition-all', barColor)} style={{ width: `${barPct}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-[9px]">
                      <span className="text-slate-400">Under</span>
                      <span className={cn('font-bold', priceColor)}>{priceLabel}</span>
                      <span className="text-slate-400">Over</span>
                    </div>
                    <p className="text-[9px] text-slate-400 mt-1.5">
                      vs avg of {priced.length} {vehicle.make} {vehicle.model} {vehicle.year}s
                    </p>
                  </>
                )}
              </div>

              {/* Specs */}
              <div className="p-4 border-b border-slate-100">
                <SpecRow label="Mileage"    value={vehicle.mileage > 0 ? `${vehicle.mileage.toLocaleString()} mi` : null} />
                <SpecRow label="Color"      value={vehicle.exterior_color} />
                <SpecRow label="Trim"       value={vehicle.trim} />
                <SpecRow label="Drivetrain" value={vehicle.drivetrain} />
                <SpecRow label="Fuel"       value={vehicle.fuel_type} />
                <SpecRow label="Condition"  value={vehicle.condition?.toUpperCase()} />
                <SpecRow label="VIN"        value={vehicle.vin} />
              </div>

              {/* View Listing */}
              <div className="px-4 pt-4 pb-2">
                <Link
                  href={`/dashboard/inventory/${vehicle.id}`}
                  className="flex items-center justify-center gap-2 w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-sm transition-all shadow-md shadow-indigo-200"
                >
                  View Listing
                </Link>
                {!isOwn && vehicle.detail_url && (
                  <a
                    href={vehicle.detail_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 w-full py-2 mt-2 text-slate-500 hover:text-slate-800 text-xs font-semibold transition-colors"
                  >
                    View Original Source <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {/* Comparable listings */}
              {priced.length > 0 && (
                <div className="border-t border-slate-100">
                  <div className="px-4 py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                        Comparables
                      </p>
                      <span className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded-full">
                        {priced.length}
                      </span>
                    </div>
                    <button
                      onClick={() => setExpanded(true)}
                      className="flex items-center gap-1 text-[10px] font-bold text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 px-2 py-1 rounded-lg transition-all"
                    >
                      <Maximize2 className="w-3 h-3" /> Expand
                    </button>
                  </div>
                  <div className="overflow-y-auto" style={{ maxHeight: 240 }}>
                    {priced
                      .sort((a, b) => a.price - b.price)
                      .map((c, i) => {
                        const isCompOwn = myVehicleIds.has(c.id)
                        const diff = vehicle.price
                          ? ((c.price - vehicle.price) / vehicle.price) * 100
                          : 0
                        const diffColor =
                          diff < -2 ? 'text-emerald-600' :
                          diff >  2 ? 'text-red-500'     : 'text-amber-500'
                        return (
                          <div
                            key={c.id ?? i}
                            className={cn(
                              'px-4 py-2.5 border-b border-slate-50 last:border-0 hover:bg-slate-50 transition-colors',
                              isCompOwn && 'bg-indigo-50/40'
                            )}
                          >
                            <div className="flex items-start justify-between gap-1 mb-0.5">
                              <div className="flex items-center gap-1 min-w-0">
                                {isCompOwn && <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 shrink-0" />}
                                <p className="text-[11px] font-semibold text-slate-700 leading-tight truncate">
                                  {c.dealer || 'Unknown Dealer'}
                                </p>
                              </div>
                              <span className="text-[11px] font-black text-slate-900 shrink-0">
                                ${c.price.toLocaleString()}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[9px] text-slate-400">
                                {c.mileage > 0 ? `${c.mileage.toLocaleString()} mi` : '—'}
                              </span>
                              {vehicle.price > 0 && (
                                <span className={cn('text-[9px] font-bold', diffColor)}>
                                  {diff > 0 ? '+' : ''}{diff.toFixed(1)}% vs mine
                                </span>
                              )}
                            </div>
                          </div>
                        )
                      })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Expanded modal */}
      {expanded && (
        <ComparisonModal
          vehicle={vehicle}
          allRows={priced}
          myOwnPrice={myOwnPrice}
          marketAvg={marketAvg}
          myVehicleIds={myVehicleIds}
          onClose={() => setExpanded(false)}
        />
      )}
    </>
  )
}
