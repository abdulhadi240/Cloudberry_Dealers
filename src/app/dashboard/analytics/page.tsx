'use client'

import React, { useState, useEffect, useMemo } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, ComposedChart, Line,
} from 'recharts'
import {
  DollarSign, TrendingUp, CheckCircle2, Percent, RefreshCw, Loader2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase'

const fmt    = (n: number) => n.toLocaleString()
const fmtMoney = (n: number) => {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `$${(n / 1_000).toFixed(1)}K`
  return `$${n}`
}

interface Vehicle {
  id: string
  make: string
  model: string
  year: number
  price: number | null
  status: string
  created_at: string
}

interface ReconCost {
  vehicle_id: string
  amount: number
}

export default function AnalyticsPage() {
  const supabase = createClient()
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [costs, setCosts] = useState<ReconCost[]>([])
  const [loading, setLoading] = useState(true)

  const fetchData = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }

    // Step 1 — get this user's listing_ids
    const { data: imports } = await supabase
      .from('user_vehicle_imports')
      .select('listing_id')
      .eq('user_id', user.id)

    const listingIds = (imports ?? []).map((i: any) => i.listing_id).filter(Boolean) as string[]

    if (!listingIds.length) { setLoading(false); return }

    // Step 2 — fetch vehicle data through vehicle_listings (price lives here)
    const { data: listingData } = await supabase
      .from('vehicle_listings')
      .select('price, vehicles(id, make, model, year, status, condition, created_at)')
      .in('id', listingIds)

    if (listingData) {
      const mapped: Vehicle[] = listingData
        .map((l: any) => {
          if (!l.vehicles) return null
          return { ...l.vehicles, price: l.price ?? null } as Vehicle
        })
        .filter(Boolean) as Vehicle[]

      setVehicles(mapped)

      const vehicleIds = mapped.map(v => v.id)
      if (vehicleIds.length > 0) {
        const { data: cData } = await supabase
          .from('recon_costs')
          .select('vehicle_id, amount')
          .in('vehicle_id', vehicleIds)
        if (cData) setCosts(cData)
      }
    }
    setLoading(false)
  }

  useEffect(() => { fetchData() }, [])

  // ── Derived data ──────────────────────────────────────────────────────────
  const sold = useMemo(() => vehicles.filter(v => v.status === 'sold'), [vehicles])

  const totalRevenue  = useMemo(() => sold.reduce((s, v) => s + (v.price ?? 0), 0), [sold])
  const totalCosts    = useMemo(() => costs.reduce((s, c) => s + (c.amount ?? 0), 0), [costs])
  const grossProfit   = totalRevenue - totalCosts
  const avgSalePrice  = sold.length ? Math.round(totalRevenue / sold.length) : 0
  const conversionRate = vehicles.length ? Math.round((sold.length / vehicles.length) * 100) : 0

  // Monthly sales + revenue (last 12 months)
  const monthlySales = useMemo(() => {
    const map: Record<string, { revenue: number; units: number }> = {}
    sold.forEach(v => {
      const d   = new Date(v.created_at)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      if (!map[key]) map[key] = { revenue: 0, units: 0 }
      map[key].revenue += v.price ?? 0
      map[key].units   += 1
    })
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([key, val]) => ({
        name: new Date(key + '-01').toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        revenue: val.revenue,
        units:   val.units,
      }))
  }, [sold])

  // Best selling makes (by units sold)
  const topMakes = useMemo(() => {
    const map: Record<string, { units: number; revenue: number }> = {}
    sold.forEach(v => {
      if (!v.make) return
      if (!map[v.make]) map[v.make] = { units: 0, revenue: 0 }
      map[v.make].units   += 1
      map[v.make].revenue += v.price ?? 0
    })
    return Object.entries(map)
      .map(([name, val]) => ({ name, ...val }))
      .sort((a, b) => b.units - a.units)
      .slice(0, 8)
  }, [sold])

  // Revenue vs recon costs by make
  const profitByMake = useMemo(() => {
    const costMap: Record<string, number> = {}
    const vehicleMap: Record<string, string> = {}
    vehicles.forEach(v => { vehicleMap[v.id] = v.make })
    costs.forEach(c => {
      const make = vehicleMap[c.vehicle_id] || 'Unknown'
      costMap[make] = (costMap[make] || 0) + c.amount
    })

    const revenueMap: Record<string, number> = {}
    sold.forEach(v => { revenueMap[v.make] = (revenueMap[v.make] || 0) + (v.price ?? 0) })

    const makes = new Set([...Object.keys(revenueMap), ...Object.keys(costMap)])
    return Array.from(makes)
      .map(make => ({
        name:    make,
        revenue: revenueMap[make] || 0,
        costs:   costMap[make]    || 0,
      }))
      .filter(m => m.revenue > 0 || m.costs > 0)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8)
  }, [vehicles, sold, costs])

  // ── KPI cards ──────────────────────────────────────────────────────────────
  const KPI_CARDS = [
    { title: 'Total Revenue',    value: fmtMoney(totalRevenue),           icon: DollarSign,   color: 'indigo'  },
    { title: 'Vehicles Sold',    value: fmt(sold.length),                  icon: CheckCircle2, color: 'emerald' },
    { title: 'Avg Sale Price',   value: avgSalePrice ? `$${fmt(avgSalePrice)}` : '—', icon: TrendingUp, color: 'indigo' },
    { title: 'Gross Profit',     value: fmtMoney(grossProfit),             icon: DollarSign,   color: grossProfit >= 0 ? 'emerald' : 'red' },
    { title: 'Conversion Rate',  value: `${conversionRate}%`,              icon: Percent,      color: 'amber'   },
  ] as const

  type Color = 'indigo' | 'emerald' | 'amber' | 'red'
  const colorMap: Record<Color, { bg: string; text: string }> = {
    indigo:  { bg: 'bg-indigo-50',  text: 'text-indigo-600'  },
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600' },
    amber:   { bg: 'bg-amber-50',   text: 'text-amber-600'   },
    red:     { bg: 'bg-red-50',     text: 'text-red-600'     },
  }

  const isEmpty = !loading && sold.length === 0

  return (
    <div className="p-8 bg-slate-50 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Sales Performance</h1>
          <p className="text-slate-500 font-medium">Revenue, profit, and conversion metrics from your sold listings</p>
        </div>
        <button
          onClick={fetchData}
          className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
          title="Refresh"
        >
          <RefreshCw className={cn('w-5 h-5', loading && 'animate-spin')} />
        </button>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8">
        {KPI_CARDS.map(kpi => {
          const c = colorMap[kpi.color as Color]
          return (
            <div key={kpi.title} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
              <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center mb-3', c.bg, c.text)}>
                <kpi.icon className="w-5 h-5" />
              </div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{kpi.title}</p>
              {loading
                ? <div className="h-7 w-20 bg-slate-100 animate-pulse rounded" />
                : <p className="text-xl font-bold text-slate-900">{kpi.value}</p>
              }
            </div>
          )
        })}
      </div>

      {/* Row 1: Monthly sales trend */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm mb-6">
        <div className="flex items-center justify-between mb-1">
          <h3 className="font-bold text-slate-900">Monthly Sales Trend</h3>
          <div className="flex items-center gap-4 text-xs font-semibold text-slate-500">
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-indigo-500 inline-block" /> Revenue</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-emerald-400 inline-block" /> Units Sold</span>
          </div>
        </div>
        <p className="text-sm text-slate-500 mb-6">Revenue and units sold per month (last 12 months)</p>
        <div className="h-[280px] relative">
          {loading && <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="w-6 h-6 text-indigo-600 animate-spin" /></div>}
          {isEmpty && <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm">No sold vehicles yet</div>}
          {!loading && !isEmpty && monthlySales.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm">No sales data</div>
          )}
          {!loading && monthlySales.length > 0 && (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={monthlySales} margin={{ left: -10 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#4f46e5" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}    />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }} />
                <YAxis yAxisId="rev" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }} tickFormatter={v => fmtMoney(v)} />
                <YAxis yAxisId="units" orientation="right" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderRadius: '10px', border: 'none', color: '#fff' }}
                  formatter={(value: unknown, name: unknown) => String(name) === 'revenue' ? [fmtMoney(Number(value)), 'Revenue'] : [Number(value), 'Units']}
                />
                <Area yAxisId="rev" type="monotone" dataKey="revenue" stroke="#4f46e5" strokeWidth={2.5} fill="url(#revGrad)" activeDot={{ r: 5, fill: '#4f46e5' }} />
                <Line yAxisId="units" type="monotone" dataKey="units" stroke="#34d399" strokeWidth={2.5} dot={false} activeDot={{ r: 5, fill: '#34d399' }} />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Row 2: Top makes + Revenue vs costs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Best selling makes */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-900 mb-0.5">Best Selling Makes</h3>
          <p className="text-sm text-slate-500 mb-6">Units sold per manufacturer</p>
          <div className="h-[260px] relative">
            {loading && <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="w-6 h-6 text-indigo-600 animate-spin" /></div>}
            {isEmpty && <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm">No sold vehicles yet</div>}
            {!loading && !isEmpty && topMakes.length === 0 && <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm">No data</div>}
            {!loading && topMakes.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topMakes} layout="vertical" margin={{ left: 0, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                  <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }} allowDecimals={false} />
                  <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }} width={60} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderRadius: '10px', border: 'none', color: '#fff' }}
                    cursor={{ fill: '#f8fafc' }}
                  />
                  <Bar dataKey="units" name="Units Sold" fill="#4f46e5" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Revenue vs recon costs by make */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-0.5">
            <h3 className="font-bold text-slate-900">Revenue vs Recon Costs</h3>
            <div className="flex items-center gap-3 text-xs font-semibold text-slate-500">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-indigo-500 inline-block" /> Revenue</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded-full bg-amber-400 inline-block" /> Costs</span>
            </div>
          </div>
          <p className="text-sm text-slate-500 mb-6">Gross comparison by make</p>
          <div className="h-[260px] relative">
            {loading && <div className="absolute inset-0 flex items-center justify-center"><Loader2 className="w-6 h-6 text-indigo-600 animate-spin" /></div>}
            {!loading && profitByMake.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm">No data yet</div>
            )}
            {!loading && profitByMake.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={profitByMake} margin={{ left: -10 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }} tickFormatter={v => fmtMoney(v)} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderRadius: '10px', border: 'none', color: '#fff' }}
                    formatter={(value: unknown, name: unknown) => [fmtMoney(Number(value)), String(name) === 'revenue' ? 'Revenue' : 'Recon Costs']}
                  />
                  <Bar dataKey="revenue" name="revenue" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="costs"   name="costs"   fill="#fbbf24" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
