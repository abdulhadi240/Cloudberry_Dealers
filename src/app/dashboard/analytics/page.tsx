'use client'

import React, { useState, useEffect } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import {
  DollarSign, TrendingUp, CheckCircle2, Percent, RefreshCw, Loader2, Download,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase'

const fmt      = (n: number) => n.toLocaleString()
const fmtMoney = (n: number) => {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `$${(n / 1_000).toFixed(1)}K`
  return `$${n}`
}

interface Summary {
  total_revenue:   number
  vehicles_sold:   number
  avg_sale_price:  number
  total_costs:     number
  gross_profit:    number
  conversion_rate: number
}

interface MonthRow  { month_key: string; month_name: string; revenue: number; units: number }
interface MakeRow   { name: string; units: number; revenue: number }

// ── Premium Monthly Tooltip ───────────────────────────────────────────────────
function MonthlyTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  const rev   = payload.find((p: any) => p.dataKey === 'revenue')?.value          || 0
  // units_segment is scaled — read real count from raw data
  const units = payload[0]?.payload?.units ?? 0
  return (
    <div className="bg-slate-800/95 backdrop-blur-sm border border-white/10 rounded-2xl px-4 py-3.5 shadow-2xl min-w-[170px]">
      <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mb-3">{label}</p>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-8">
          <span className="flex items-center gap-1.5 text-xs text-slate-400">
            <span className="w-2 h-2 rounded-full bg-indigo-400 shrink-0" /> Revenue
          </span>
          <span className="text-sm font-black text-white">{fmtMoney(rev)}</span>
        </div>
        <div className="flex items-center justify-between gap-8">
          <span className="flex items-center gap-1.5 text-xs text-slate-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" /> Units
          </span>
          <span className="text-sm font-black text-white">{units}</span>
        </div>
        {rev > 0 && units > 0 && (
          <div className="pt-2 mt-1 border-t border-white/10 flex items-center justify-between">
            <span className="text-[10px] text-slate-500">Avg / vehicle</span>
            <span className="text-xs font-bold text-slate-300">{fmtMoney(Math.round(rev / units))}</span>
          </div>
        )}
      </div>
    </div>
  )
}

// Shared dark tooltip style applied to all charts
const TOOLTIP_STYLE = {
  contentStyle: { backgroundColor: '#0f172a', borderRadius: '10px', border: 'none' },
  labelStyle:   { color: '#f1f5f9', fontWeight: 700, marginBottom: 4 },
  itemStyle:    { color: '#e2e8f0' },
  cursor:       { fill: '#f8fafc' },
}

export default function AnalyticsPage() {
  const supabase = createClient()

  const handlePrint = () => {
    window.print()
  }

  const [loading,     setLoading]     = useState(true)
  const [summary,     setSummary]     = useState<Summary | null>(null)
  const [monthly,     setMonthly]     = useState<MonthRow[]>([])
  const [topMakes,    setTopMakes]    = useState<MakeRow[]>([])
  const [period,      setPeriod]      = useState<3 | 6 | 12>(12)

  const fetchData = async () => {
    setLoading(true)

    const [sumRes, monthRes, makesRes] = await Promise.all([
      supabase.rpc('get_user_analytics_summary'),
      supabase.rpc('get_user_monthly_sales'),
      supabase.rpc('get_user_top_makes', { p_limit: 8 }),
    ])

    if (sumRes.data && sumRes.data.length > 0) {
      const s = sumRes.data[0]
      setSummary({
        total_revenue:   Number(s.total_revenue)   || 0,
        vehicles_sold:   Number(s.vehicles_sold)   || 0,
        avg_sale_price:  Number(s.avg_sale_price)  || 0,
        total_costs:     Number(s.total_costs)     || 0,
        gross_profit:    Number(s.gross_profit)    || 0,
        conversion_rate: Number(s.conversion_rate) || 0,
      })
    }

    if (monthRes.data) {
      setMonthly(monthRes.data.map((r: any) => ({
        month_key:  r.month_key,
        month_name: r.month_name,
        revenue:    Number(r.revenue) || 0,
        units:      Number(r.units)   || 0,
      })))
    }

    if (makesRes.data) {
      setTopMakes(makesRes.data.map((r: any) => ({
        name:    r.name,
        units:   Number(r.units)   || 0,
        revenue: Number(r.revenue) || 0,
      })))
    }

    setLoading(false)
  }

  useEffect(() => { fetchData() }, [])

  // ── KPI cards ──────────────────────────────────────────────────────────────
  const isEmpty = !loading && (summary?.vehicles_sold ?? 0) === 0

  type Color = 'indigo' | 'emerald' | 'amber' | 'red'
  const colorMap: Record<Color, { bg: string; text: string }> = {
    indigo:  { bg: 'bg-indigo-50',  text: 'text-indigo-600'  },
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600' },
    amber:   { bg: 'bg-amber-50',   text: 'text-amber-600'   },
    red:     { bg: 'bg-red-50',     text: 'text-red-600'     },
  }

  const KPI_CARDS = [
    {
      title: 'Total Revenue',
      value: summary ? fmtMoney(summary.total_revenue) : '—',
      icon:  DollarSign,
      color: 'indigo' as Color,
    },
    {
      title: 'Vehicles Sold',
      value: summary ? fmt(summary.vehicles_sold) : '—',
      icon:  CheckCircle2,
      color: 'emerald' as Color,
    },
    {
      title: 'Avg Sale Price',
      value: summary?.avg_sale_price ? `$${fmt(summary.avg_sale_price)}` : '—',
      icon:  TrendingUp,
      color: 'indigo' as Color,
    },
    {
      title: 'Gross Profit',
      value: summary ? fmtMoney(summary.gross_profit) : '—',
      icon:  DollarSign,
      color: (summary && summary.gross_profit >= 0 ? 'emerald' : 'red') as Color,
    },
    {
      title: 'Conversion Rate',
      value: summary ? `${summary.conversion_rate}%` : '—',
      icon:  Percent,
      color: 'amber' as Color,
    },
  ]

  return (
    <div className="p-8 bg-slate-50 min-h-screen cb-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Sales Performance</h1>
          <p className="text-slate-500 font-medium">Revenue, profit, and conversion metrics from your sold listings</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl shadow-md shadow-indigo-200 hover:-translate-y-0.5 hover:shadow-lg active:scale-95 transition-all duration-200 print:hidden"
          >
            <Download className="w-4 h-4" />
            Download PDF
          </button>
          <button
            onClick={fetchData}
            className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all group print:hidden"
            title="Refresh"
          >
            <RefreshCw className={cn('w-5 h-5 transition-transform duration-500 group-hover:rotate-180', loading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-8 cb-stagger">
        {KPI_CARDS.map(kpi => {
          const c = colorMap[kpi.color]
          return (
            <div key={kpi.title} className="cb-slide-up cb-card bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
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

      {/* Row 1: Monthly sales trend — premium dark card */}
      {(() => {
        const sliced      = monthly.slice(-period)
        const totalRev    = sliced.reduce((s, r) => s + r.revenue, 0)
        const totalUnits  = sliced.reduce((s, r) => s + r.units, 0)
        const bestMonth   = sliced.reduce((best, r) => r.revenue > (best?.revenue ?? 0) ? r : best, sliced[0])
        const prevSlice   = monthly.slice(-(period * 2), -period)
        const prevRev     = prevSlice.reduce((s, r) => s + r.revenue, 0)
        const revChange   = prevRev > 0 ? ((totalRev - prevRev) / prevRev) * 100 : null

        return (
          <div className="cb-fade-in relative rounded-3xl mb-6 overflow-hidden bg-white border border-slate-200 shadow-sm" style={{ animationDelay: '200ms' }}>

            <div className="relative z-10 p-6 pb-0">
              {/* Top row: title + period tabs */}
              <div className="flex items-start justify-between mb-6">
                <div>
                  <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest mb-2">Monthly Sales Trend</p>
                  <div className="flex items-baseline gap-3 flex-wrap">
                    {loading
                      ? <div className="h-10 w-36 bg-slate-100 animate-pulse rounded-xl" />
                      : <span className="text-4xl font-black text-slate-900 tracking-tight">{fmtMoney(totalRev)}</span>
                    }
                    {revChange !== null && !loading && (
                      <span className={cn(
                        'flex items-center gap-1 text-sm font-bold px-2.5 py-0.5 rounded-full',
                        revChange >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-red-50 text-red-500'
                      )}>
                        <TrendingUp className={cn('w-3.5 h-3.5', revChange < 0 && 'rotate-180')} />
                        {revChange > 0 ? '+' : ''}{revChange.toFixed(1)}%
                      </span>
                    )}
                  </div>
                  <p className="text-slate-400 text-xs mt-1.5">
                    {loading ? '' : `${totalUnits} vehicles sold${bestMonth ? ` · Best: ${bestMonth.month_name} (${fmtMoney(bestMonth.revenue)})` : ''}`}
                  </p>
                </div>

                <div className="flex flex-col items-end gap-3">
                  {/* Period tabs */}
                  <div className="flex items-center bg-slate-100 border border-slate-200 rounded-xl p-0.5 gap-0.5">
                    {([3, 6, 12] as const).map(p => (
                      <button
                        key={p}
                        onClick={() => setPeriod(p)}
                        className={cn(
                          'px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200',
                          period === p
                            ? 'bg-indigo-600 text-white shadow-md shadow-indigo-200'
                            : 'text-slate-500 hover:text-slate-700'
                        )}
                      >
                        {p}M
                      </button>
                    ))}
                  </div>
                  {/* Legend */}
                  <div className="flex items-center gap-4">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                      <span className="w-3 h-3 rounded bg-indigo-500 inline-block" /> Revenue
                    </span>
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                      <span className="w-3 h-3 rounded bg-emerald-400 inline-block opacity-75" /> Units
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Chart */}
            <div className="relative z-10 h-[240px] px-2 pb-4">
              {loading && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
                </div>
              )}
              {!loading && isEmpty && (
                <div className="absolute inset-0 flex items-center justify-center text-slate-600 text-sm">No sold vehicles yet</div>
              )}
              {!loading && !isEmpty && sliced.length === 0 && (
                <div className="absolute inset-0 flex items-center justify-center text-slate-600 text-sm">No sales data for this period</div>
              )}
              {!loading && sliced.length > 0 && (() => {
                // Scale units onto the revenue axis so the emerald segment is visible (~20% of max bar)
                const maxRev   = Math.max(...sliced.map(r => r.revenue), 1)
                const maxUnits = Math.max(...sliced.map(r => r.units), 1)
                const scale    = (maxRev * 0.22) / maxUnits
                const chartData = sliced.map(r => ({ ...r, units_segment: r.units * scale }))

                return (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ left: 4, right: 4, top: 8, bottom: 0 }} barCategoryGap="28%">
                      <defs>
                        <linearGradient id="revBarGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%"   stopColor="#818cf8" />
                          <stop offset="100%" stopColor="#4f46e5" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis
                        dataKey="month_name"
                        axisLine={false} tickLine={false}
                        tick={{ fontSize: 11, fontWeight: 600, fill: '#64748b' }}
                        dy={8}
                      />
                      <YAxis
                        axisLine={false} tickLine={false}
                        tick={{ fontSize: 10, fill: '#94a3b8' }}
                        tickFormatter={v => fmtMoney(Number(v))}
                        width={48}
                      />
                      <Tooltip
                        content={<MonthlyTooltip />}
                        cursor={{ fill: 'rgba(255,255,255,0.04)', radius: 8 }}
                      />
                      {/* Revenue — bottom segment */}
                      <Bar dataKey="revenue" stackId="stack" fill="url(#revBarGrad)" radius={[0, 0, 4, 4]} />
                      {/* Units — top segment (scaled for visibility) */}
                      <Bar dataKey="units_segment" stackId="stack" fill="#34d399" fillOpacity={0.75} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )
              })()}
            </div>

            {/* Bottom stat strip */}
            {!loading && sliced.length > 0 && (
              <div className="grid grid-cols-3 border-t border-slate-100">
                {[
                  { label: 'Total Revenue', value: fmtMoney(totalRev) },
                  { label: 'Vehicles Sold', value: `${totalUnits}`    },
                  { label: 'Avg / Vehicle', value: totalUnits > 0 ? fmtMoney(Math.round(totalRev / totalUnits)) : '—' },
                ].map((s, i) => (
                  <div key={s.label} className={cn('px-6 py-4', i < 2 && 'border-r border-slate-100')}>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{s.label}</p>
                    <p className="text-lg font-black text-slate-900">{s.value}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })()}

      {/* Row 2: Best Selling Makes — full width */}
      <div className="cb-fade-in bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow duration-200" style={{ animationDelay: '280ms' }}>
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
                <Tooltip {...TOOLTIP_STYLE} />
                <Bar dataKey="units" name="Units Sold" fill="#4f46e5" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  )
}
