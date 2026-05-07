'use client'

import React, { useState, useEffect, useMemo } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, PieChart, Pie, Cell,
} from 'recharts'
import {
  Car, DollarSign, Activity, CheckCircle2, TrendingUp, RefreshCw, Loader2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase'

const CHART_COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']

const fmt = (n: number) => n.toLocaleString()
const fmtMoney = (n: number) => {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`
  return `$${n}`
}

interface Vehicle {
  id: string
  make: string
  model: string
  year: number
  price: number | null
  status: string
  condition: string
  created_at: string
}

export default function AnalyticsPage() {
  const supabase = createClient()
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [loading, setLoading] = useState(true)

  const fetchData = async () => {
    setLoading(true)
    const { data } = await supabase
      .from('vehicles')
      .select('id, make, model, year, price, status, condition, created_at')
      .order('created_at', { ascending: true })
    if (data) setVehicles(data)
    setLoading(false)
  }

  useEffect(() => { fetchData() }, [])

  // ── KPIs ──────────────────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    const withPrice = vehicles.filter(v => v.price != null)
    const totalValue = withPrice.reduce((s, v) => s + (v.price ?? 0), 0)
    return {
      total: vehicles.length,
      active: vehicles.filter(v => v.status === 'active').length,
      sold: vehicles.filter(v => v.status === 'sold').length,
      totalValue,
      avgPrice: withPrice.length ? Math.round(totalValue / withPrice.length) : 0,
    }
  }, [vehicles])

  // ── Chart data ────────────────────────────────────────────────────────────
  const byMake = useMemo(() => {
    const map: Record<string, number> = {}
    vehicles.forEach(v => { if (v.make) map[v.make] = (map[v.make] || 0) + 1 })
    return Object.entries(map)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
  }, [vehicles])

  const byStatus = useMemo(() => {
    const map: Record<string, number> = {}
    vehicles.forEach(v => {
      const label = (v.status || 'unknown')
        .replace(/-/g, ' ')
        .replace(/\b\w/g, c => c.toUpperCase())
      map[label] = (map[label] || 0) + 1
    })
    return Object.entries(map).map(([name, value]) => ({ name, value }))
  }, [vehicles])

  const byMonth = useMemo(() => {
    const map: Record<string, number> = {}
    vehicles.forEach(v => {
      const d = new Date(v.created_at)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      map[key] = (map[key] || 0) + 1
    })
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([key, count]) => ({
        name: new Date(key + '-01').toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
        count,
      }))
  }, [vehicles])

  const byCondition = useMemo(() => {
    const map: Record<string, number> = {}
    vehicles.forEach(v => {
      const label = v.condition || 'Unknown'
      map[label] = (map[label] || 0) + 1
    })
    return Object.entries(map).map(([name, value]) => ({ name, value }))
  }, [vehicles])

  // ── KPI strip config ──────────────────────────────────────────────────────
  const KPI_CARDS = [
    { title: 'Total Vehicles',   value: fmt(kpis.total),                        icon: Car,          color: 'indigo' },
    { title: 'Active Listings',  value: fmt(kpis.active),                       icon: Activity,     color: 'emerald' },
    { title: 'Total Sold',       value: fmt(kpis.sold),                         icon: CheckCircle2, color: 'amber' },
    { title: 'Fleet Value',      value: fmtMoney(kpis.totalValue),              icon: DollarSign,   color: 'indigo' },
    { title: 'Avg List Price',   value: kpis.avgPrice ? `$${fmt(kpis.avgPrice)}` : '—', icon: TrendingUp, color: 'emerald' },
  ] as const

  const colorMap = {
    indigo:  { bg: 'bg-indigo-50',  text: 'text-indigo-600'  },
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600' },
    amber:   { bg: 'bg-amber-50',   text: 'text-amber-600'   },
  }

  return (
    <div className="p-8 bg-slate-50 min-h-screen">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Inventory Analytics</h1>
          <p className="text-slate-500 font-medium">Real-time metrics from your listings</p>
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
        {KPI_CARDS.map(kpi => (
          <div
            key={kpi.title}
            className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all"
          >
            <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center mb-3', colorMap[kpi.color].bg, colorMap[kpi.color].text)}>
              <kpi.icon className="w-5 h-5" />
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{kpi.title}</p>
            {loading
              ? <div className="h-7 w-20 bg-slate-100 animate-pulse rounded" />
              : <p className="text-xl font-bold text-slate-900">{kpi.value}</p>
            }
          </div>
        ))}
      </div>

      {/* Row 1: By Make + Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-900 mb-0.5">Inventory by Make</h3>
          <p className="text-sm text-slate-500 mb-6">Vehicle count per manufacturer</p>
          <div className="h-[280px] relative">
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />
              </div>
            )}
            {!loading && byMake.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm">
                No vehicles yet
              </div>
            )}
            {!loading && byMake.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byMake} margin={{ left: -10 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderRadius: '10px', border: 'none', color: '#fff' }}
                    cursor={{ fill: '#f8fafc' }}
                  />
                  <Bar dataKey="count" name="Vehicles" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col">
          <h3 className="font-bold text-slate-900 mb-0.5">Status Breakdown</h3>
          <p className="text-sm text-slate-500 mb-4">Active, sold &amp; archived split</p>
          <div className="flex-1 flex items-center justify-center relative min-h-[180px]">
            {loading && <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />}
            {!loading && byStatus.length === 0 && <span className="text-slate-400 text-sm">No data yet</span>}
            {!loading && byStatus.length > 0 && (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={byStatus} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={4} dataKey="value">
                    {byStatus.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,.1)' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          {!loading && byStatus.length > 0 && (
            <div className="space-y-2.5 mt-2">
              {byStatus.map((s, i) => (
                <div key={s.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                    <span className="text-xs font-semibold text-slate-600">{s.name}</span>
                  </div>
                  <span className="text-xs font-bold text-slate-900">{s.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Monthly trend + Condition mix */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
          <h3 className="font-bold text-slate-900 mb-0.5">Listings Added Over Time</h3>
          <p className="text-sm text-slate-500 mb-6">Vehicles added per month (last 12 months)</p>
          <div className="h-[240px] relative">
            {loading && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />
              </div>
            )}
            {!loading && byMonth.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm">
                No data yet
              </div>
            )}
            {!loading && byMonth.length > 0 && (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={byMonth} margin={{ left: -10 }}>
                  <defs>
                    <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.15} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0f172a', borderRadius: '10px', border: 'none', color: '#fff' }}
                  />
                  <Area type="monotone" dataKey="count" name="Added" stroke="#4f46e5" strokeWidth={2.5} fill="url(#areaGrad)" activeDot={{ r: 5, fill: '#4f46e5' }} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col">
          <h3 className="font-bold text-slate-900 mb-0.5">Condition Mix</h3>
          <p className="text-sm text-slate-500 mb-4">New / used / CPO split</p>
          <div className="flex-1 flex items-center justify-center relative min-h-[180px]">
            {loading && <Loader2 className="w-6 h-6 text-indigo-600 animate-spin" />}
            {!loading && byCondition.length === 0 && <span className="text-slate-400 text-sm">No data yet</span>}
            {!loading && byCondition.length > 0 && (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={byCondition} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={4} dataKey="value">
                    {byCondition.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[(i + 2) % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ borderRadius: '10px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,.1)' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          {!loading && byCondition.length > 0 && (
            <div className="space-y-2.5 mt-2">
              {byCondition.map((c, i) => (
                <div key={c.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CHART_COLORS[(i + 2) % CHART_COLORS.length] }} />
                    <span className="text-xs font-semibold text-slate-600">{c.name}</span>
                  </div>
                  <span className="text-xs font-bold text-slate-900">{c.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
