'use client'

import React, { useState, useEffect } from 'react'
import { 
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area,
  PieChart, Pie, Cell
} from 'recharts'
import { TrendingUp, TrendingDown, Users, DollarSign, Package, Activity, ArrowUpRight, ArrowDownRight, RefreshCw, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

const kpis = [
  { title: 'Inventory Turns', value: '4.2x', change: '+12%', trend: 'up', icon: Activity, color: 'indigo' },
  { title: 'Total Goods Sold', value: '$95.2M', change: '+8.4%', trend: 'up', icon: DollarSign, color: 'emerald' },
  { title: 'Avg Raw Material', value: '$18,400', change: '-2.1%', trend: 'down', icon: Package, color: 'amber' },
  { title: 'Active Leads', value: '1,248', change: '+18.5%', trend: 'up', icon: Users, color: 'indigo' },
]

const performanceData = [
  { name: 'Mon', sales: 4000, revenue: 2400 },
  { name: 'Tue', sales: 3000, revenue: 1398 },
  { name: 'Wed', sales: 2000, revenue: 9800 },
  { name: 'Thu', sales: 2780, revenue: 3908 },
  { name: 'Fri', sales: 1890, revenue: 4800 },
  { name: 'Sat', sales: 2390, revenue: 3800 },
  { name: 'Sun', sales: 3490, revenue: 4300 },
]

const inventoryByVendor = [
  { name: 'Vendor A', value: 400 },
  { name: 'Vendor B', value: 300 },
  { name: 'Vendor C', value: 300 },
  { name: 'Vendor D', value: 200 },
]

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ef4444']

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Simulate data fetch for a perfectly functioning UI feel
    const timer = setTimeout(() => {
      setLoading(false)
    }, 1200)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="p-8 bg-slate-50 min-h-screen">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Operational Analytics</h1>
          <p className="text-slate-500 font-medium">Real-time performance metrics and inventory health</p>
        </div>
        <button 
          onClick={() => setLoading(true)} 
          className="p-2 text-slate-400 hover:text-brand-indigo hover:bg-brand-indigo/10 rounded-lg transition-all"
          title="Refresh Data"
        >
          <RefreshCw className={cn("w-5 h-5", loading && "animate-spin")} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {kpis.map((kpi) => (
          <div key={kpi.title} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm transition-all hover:shadow-xl hover:shadow-brand-indigo/5 hover:-translate-y-1 cursor-pointer group">
            <div className="flex items-center justify-between mb-4">
              <div className={cn(
                "w-12 h-12 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-110",
                kpi.color === 'indigo' ? "bg-brand-indigo/10 text-brand-indigo" : 
                kpi.color === 'emerald' ? "bg-brand-emerald/10 text-brand-emerald" : "bg-brand-amber/10 text-brand-amber"
              )}>
                <kpi.icon className="w-6 h-6" />
              </div>
              <div className={cn(
                "flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-full",
                kpi.trend === 'up' ? "bg-brand-emerald/10 text-brand-emerald" : "bg-red-50 text-red-500"
              )}>
                {kpi.trend === 'up' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {kpi.change}
              </div>
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 group-hover:text-slate-500 transition-colors">{kpi.title}</p>
            {loading ? (
              <div className="h-8 w-24 bg-slate-100 animate-pulse rounded-lg mt-1"></div>
            ) : (
              <h3 className="text-2xl font-bold text-slate-900 group-hover:text-brand-indigo transition-colors">{kpi.value}</h3>
            )}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-8 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-xl font-bold text-slate-900">Transaction Activity</h3>
              <p className="text-sm text-slate-500 font-medium">Weekly sales vs revenue performance</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity">
                <div className="w-3 h-3 rounded-full bg-brand-indigo"></div>
                <span className="text-xs font-bold text-slate-600">Sales</span>
              </div>
              <div className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity">
                <div className="w-3 h-3 rounded-full bg-slate-300"></div>
                <span className="text-xs font-bold text-slate-600">Revenue</span>
              </div>
            </div>
          </div>
          <div className="h-[350px] relative">
            {loading ? (
              <div className="absolute inset-0 flex items-center justify-center bg-white/50 backdrop-blur-sm z-10 rounded-xl">
                <Loader2 className="w-8 h-8 text-brand-indigo animate-spin" />
              </div>
            ) : null}
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={performanceData}>
                <defs>
                  <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 600, fill: '#64748b' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fontWeight: 600, fill: '#64748b' }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderRadius: '12px', border: 'none', color: '#fff', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}
                  itemStyle={{ fontWeight: 'bold' }}
                  cursor={{ stroke: '#cbd5e1', strokeWidth: 1, strokeDasharray: '5 5' }}
                />
                <Area type="monotone" dataKey="sales" stroke="#4f46e5" strokeWidth={3} fillOpacity={1} fill="url(#colorSales)" activeDot={{ r: 6, strokeWidth: 0, fill: '#4f46e5' }} />
                <Area type="monotone" dataKey="revenue" stroke="#94a3b8" strokeWidth={3} fill="transparent" strokeDasharray="5 5" activeDot={{ r: 6, strokeWidth: 0, fill: '#94a3b8' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm flex flex-col hover:shadow-md transition-shadow">
          <h3 className="text-xl font-bold text-slate-900 mb-2">Inventory by Vendor</h3>
          <p className="text-sm text-slate-500 font-medium mb-8">Stock distribution across suppliers</p>
          <div className="flex-1 flex items-center justify-center relative">
            {loading ? (
              <div className="absolute inset-0 flex items-center justify-center bg-white/50 backdrop-blur-sm z-10 rounded-xl">
                <Loader2 className="w-8 h-8 text-brand-indigo animate-spin" />
              </div>
            ) : null}
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={inventoryByVendor}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {inventoryByVendor.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} className="hover:opacity-80 transition-opacity cursor-pointer outline-none" />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}
                  itemStyle={{ fontWeight: 'bold', color: '#0f172a' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-3 mt-4">
            {inventoryByVendor.map((entry, index) => (
              <div key={entry.name} className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }}></div>
                  <span className="text-xs font-bold text-slate-600">{entry.name}</span>
                </div>
                <span className="text-xs font-black text-slate-900">
                  {loading ? <span className="inline-block w-6 h-3 bg-slate-200 animate-pulse rounded"></span> : `${((entry.value / 1200) * 100).toFixed(0)}%`}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
