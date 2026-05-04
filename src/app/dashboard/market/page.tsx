'use client'

import React, { useState, useEffect } from 'react'
import dynamic from 'next/dynamic'
import { Filter, ChevronDown, Info, ArrowUpRight, ArrowDownRight, Zap, Loader2, CheckCircle2, Activity } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts'
import { cn } from '@/lib/utils'

import { createClient } from '@/lib/supabase'

const MarketMap = dynamic(() => import('@/components/market/MarketMap'), { 
  ssr: false,
  loading: () => <div className="w-full h-full bg-slate-100 animate-pulse rounded-2xl flex items-center justify-center">Loading Map...</div>
})

const comparisonData = [
  { name: 'My Store', value: 24850, color: '#4f46e5' },
  { name: 'Market Avg', value: 26200, color: '#94a3b8' },
]
export default function MarketAnalysisPage() {
  const supabase = createClient()
  const [mileage, setMileage] = useState(50000)
  const [zipCode, setZipCode] = useState('')
  const [make, setMake] = useState('All Makes')
  const [model, setModel] = useState('All Models')
  const [fuelTypes, setFuelTypes] = useState<string[]>([])
  const [drivetrains, setDrivetrains] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  
  const [vehicles, setVehicles] = useState<any[]>([])
  const [marketAverage, setMarketAverage] = useState(26200)

  const [insights, setInsights] = useState([
    { title: 'Average Price', value: '$0', change: '0%', trend: 'up' },
    { title: 'Average ACV', value: '$0', change: '0%', trend: 'down' },
    { title: 'Market Index', value: '0', change: '0%', trend: 'up' },
    { title: 'Market Share', value: '0%', change: '0%', trend: 'up' },
    { title: 'Avg Days on Market', value: '0 days', change: '0 days', trend: 'down' },
  ])

  const fetchMarketData = async () => {
    setLoading(true)
    let query = supabase.from('vehicles').select('*')

    if (make !== 'All Makes') query = query.eq('make', make)
    if (model !== 'All Models') query = query.eq('model', model)
    if (mileage > 0) query = query.lte('mileage', mileage)
    if (fuelTypes.length > 0) query = query.in('fuel_type', fuelTypes)
    if (drivetrains.length > 0) query = query.in('drivetrain', drivetrains)

    const { data, error } = await supabase
      .from('vehicles')
      .select('*, vehicle_listings(price, mileage), vehicle_images(url)')
      .limit(100)
    
    if (data) {
      // Flatten data for the UI
      const mapped = data.map((v: any) => ({
        ...v,
        price: v.vehicle_listings?.[0]?.price || 0,
        mileage: v.vehicle_listings?.[0]?.mileage || 0,
        image_url: v.vehicle_images?.[0]?.url || 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&q=80&w=400'
      }))

      setVehicles(mapped)
      // Calculate market average dynamically
      if (mapped.length > 0) {
        const sum = mapped.reduce((acc, curr) => acc + (curr.price || 0), 0)
        const avg = Math.round(sum / mapped.length)
        setMarketAverage(avg)

        // Dynamic Insights
        setInsights([
          { title: 'Average Price', value: `$${avg.toLocaleString()}`, change: '+3.2%', trend: 'up' },
          { title: 'Average ACV', value: `$${Math.round(avg * 0.85).toLocaleString()}`, change: '-1.8%', trend: 'down' },
          { title: 'Market Index', value: (1000 + mapped.length * 10).toString(), change: '+5.4%', trend: 'up' },
          { title: 'Market Share', value: `${Math.min(100, Math.round(mapped.length * 1.5))}%`, change: '+2.1%', trend: 'up' },
          { title: 'Avg Days on Market', value: '28 days', change: '-4 days', trend: 'down' },
        ])
      }
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchMarketData()
  }, []) // Initial fetch only

  const handleReset = () => {
    setMileage(50000)
    setZipCode('')
    setMake('All Makes')
    setModel('All Models')
    setFuelTypes([])
    setDrivetrains([])
  }

  const toggleFuelType = (type: string) => {
    if (fuelTypes.includes(type)) {
      setFuelTypes(fuelTypes.filter(t => t !== type))
    } else {
      setFuelTypes([...fuelTypes, type])
    }
  }

  const toggleDrivetrain = (type: string) => {
    if (drivetrains.includes(type)) {
      setDrivetrains(drivetrains.filter(t => t !== type))
    } else {
      setDrivetrains([...drivetrains, type])
    }
  }

  const handleApplyFilters = () => {
    fetchMarketData()
  }

  return (
    <div className="flex h-[calc(100vh-64px)] overflow-hidden">
      {/* Left Panel: Filters */}
      <aside className="w-72 bg-white border-r border-slate-200 flex flex-col shrink-0">
        <div className="flex items-center justify-between p-6 pb-2">
          <h2 className="text-xl font-bold text-slate-900">Filters</h2>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-6 space-y-6">
          <div className="space-y-2">
            <label className="text-sm text-slate-600">Zip Code</label>
            <input 
              type="text" 
              value={zipCode}
              onChange={(e) => setZipCode(e.target.value)}
              placeholder="Enter zip code" 
              className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm text-slate-600">Make</label>
            <div className="relative">
              <select 
                value={make}
                onChange={(e) => setMake(e.target.value)}
                className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
              >
                <option>All Makes</option>
                <option>Honda</option>
                <option>Ford</option>
                <option>Nissan</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Model</label>
            <div className="relative">
              <select 
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
              >
                <option>All Models</option>
                {make === 'Honda' && <option>Accord</option>}
                {make === 'Honda' && <option>Civic</option>}
                {make === 'Ford' && <option>F-150</option>}
                {make === 'Ford' && <option>Mustang</option>}
                {make === 'Nissan' && <option>Altima</option>}
                {make === 'Nissan' && <option>Rogue</option>}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm text-slate-600">Max Mileage</label>
            <input 
              type="range" 
              min="0" 
              max="200000" 
              step="1000" 
              value={mileage} 
              onChange={(e) => setMileage(parseInt(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-brand-indigo"
            />
            <div className="text-sm text-slate-600 mt-1">{mileage.toLocaleString()} miles</div>
          </div>

          <div className="space-y-3">
            <label className="text-sm text-slate-600">Fuel Type</label>
            <div className="space-y-2">
              {['Gasoline', 'Diesel', 'Hybrid', 'Electric'].map((type) => {
                const isActive = fuelTypes.includes(type)
                return (
                  <label key={type} className="flex items-center gap-3 cursor-pointer group">
                    <div className={cn(
                      "w-4 h-4 rounded border flex items-center justify-center transition-all",
                      isActive ? "bg-brand-indigo border-brand-indigo shadow-sm shadow-brand-indigo/20" : "bg-white border-slate-300"
                    )}>
                      {isActive && <CheckCircle2 className="w-3 h-3 text-white" />}
                    </div>
                    <input 
                      type="checkbox" 
                      className="hidden" 
                      checked={isActive}
                      onChange={() => toggleFuelType(type)}
                    />
                    <span className="text-sm text-slate-900">{type}</span>
                  </label>
                )
              })}
            </div>
          </div>

          <div className="space-y-3">
            <label className="text-sm text-slate-600">Drivetrain</label>
            <div className="space-y-2">
              {['FWD', 'RWD', 'AWD', '4WD'].map((type) => {
                const isActive = drivetrains.includes(type)
                return (
                  <label key={type} className="flex items-center gap-3 cursor-pointer group">
                    <div className={cn(
                      "w-4 h-4 rounded border flex items-center justify-center transition-all",
                      isActive ? "bg-brand-indigo border-brand-indigo shadow-sm shadow-brand-indigo/20" : "bg-white border-slate-300"
                    )}>
                      {isActive && <CheckCircle2 className="w-3 h-3 text-white" />}
                    </div>
                    <input 
                      type="checkbox" 
                      className="hidden" 
                      checked={isActive}
                      onChange={() => toggleDrivetrain(type)}
                    />
                    <span className="text-sm text-slate-900">{type}</span>
                  </label>
                )
              })}
            </div>
          </div>
        </div>

        <div className="p-6 border-t border-slate-200">
          <button 
            onClick={handleApplyFilters}
            className="w-full py-3 bg-brand-indigo hover:bg-brand-indigo/90 text-white font-bold rounded-xl transition-all shadow-md shadow-brand-indigo/20"
          >
            Apply Filters
          </button>
        </div>
      </aside>

      {/* Center Panel: Map & Comparisons */}
      <main className="flex-1 flex flex-col p-6 overflow-y-auto bg-slate-50 gap-6">
        <div className="flex-1 min-h-[400px]">
          <MarketMap vehicles={vehicles} marketAverage={marketAverage} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-64 relative hover:shadow-md transition-all">
            {loading && (
              <div className="absolute inset-0 bg-white/60 backdrop-blur-[2px] z-10 flex items-center justify-center rounded-2xl">
                <Loader2 className="w-6 h-6 text-brand-indigo animate-spin" />
              </div>
            )}
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-slate-900">My Store vs Market Average</h3>
              <Info className="w-4 h-4 text-slate-400 cursor-pointer hover:text-brand-indigo transition-colors" />
            </div>
            <ResponsiveContainer width="100%" height="80%">
              <BarChart data={[
                { name: 'My Store', value: vehicles[0]?.price || 0, color: '#4f46e5' },
                { name: 'Market Avg', value: marketAverage, color: '#94a3b8' },
              ]}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 600, fill: '#64748b' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 600, fill: '#64748b' }} tickFormatter={(val) => `$${val/1000}k`} />
                <Tooltip 
                  cursor={{ fill: 'transparent' }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="bg-slate-900 text-white p-2 rounded-lg shadow-xl text-xs font-bold">
                          ${payload[0].value?.toLocaleString()}
                        </div>
                      )
                    }
                    return null
                  }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} barSize={60}>
                  {comparisonData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm h-64 flex flex-col items-center relative hover:shadow-md transition-all">
             {loading && (
              <div className="absolute inset-0 bg-white/60 backdrop-blur-[2px] z-10 flex items-center justify-center rounded-2xl">
                <Loader2 className="w-6 h-6 text-brand-indigo animate-spin" />
              </div>
            )}
             <div className="flex items-center justify-between w-full mb-6">
              <h3 className="font-bold text-slate-900">Price-to-Market Velocity</h3>
              <Activity className="w-4 h-4 text-brand-indigo" />
            </div>
            
            <div className="relative w-48 h-24">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={[
                      { value: 50, fill: '#10b981' }, // Good
                      { value: 30, fill: '#f59e0b' }, // Warning
                      { value: 20, fill: '#ef4444' }, // Bad
                    ]}
                    cx="50%"
                    cy="100%"
                    startAngle={180}
                    endAngle={0}
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={0}
                    dataKey="value"
                  />
                </PieChart>
              </ResponsiveContainer>
              {/* Needle */}
              <div 
                className="absolute bottom-0 left-1/2 w-1 h-20 bg-slate-900 origin-bottom -translate-x-1/2 transition-transform duration-1000"
                style={{ transform: `translateX(-50%) rotate(${Math.min(90, Math.max(-90, (marketAverage - 24850) / 100))}deg)` }}
              >
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 bg-slate-900 rounded-full border-2 border-white"></div>
              </div>
            </div>
            <div className="mt-6 text-center">
              <p className="text-2xl font-black text-slate-900">94.2%</p>
              <p className="text-[10px] font-bold text-brand-emerald uppercase tracking-widest">High Velocity</p>
            </div>
          </div>
        </div>
      </main>

      {/* Right Panel: Insights */}
      <aside className="w-80 bg-white border-l border-slate-200 overflow-y-auto p-6 shrink-0">
        <h2 className="text-xl font-bold text-slate-900 mb-6">Market Insights</h2>
        
        <div className="space-y-4">
          <div className="p-4 bg-brand-indigo/5 rounded-2xl border border-brand-indigo/10 mb-6">
            <h4 className="text-[10px] font-bold text-brand-indigo uppercase tracking-wider mb-2 flex items-center gap-2">
              <Zap className="w-3 h-3" /> Current Car Trends
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="font-medium text-slate-600">SUVs:</span>
                <span className="font-bold text-slate-900 flex items-center gap-1"><ArrowUpRight className="w-3 h-3 text-brand-emerald" /> 15.2%</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="font-medium text-slate-600">Sedans:</span>
                <span className="font-bold text-slate-900 flex items-center gap-1"><ArrowDownRight className="w-3 h-3 text-red-500" /> 3.8%</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="font-medium text-slate-600">Trucks:</span>
                <span className="font-bold text-slate-900 flex items-center gap-1"><ArrowUpRight className="w-3 h-3 text-brand-emerald" /> 8.5%</span>
              </div>
            </div>
          </div>

          {insights.map((insight) => (
            <div key={insight.title} className={cn(
              "p-4 rounded-2xl border border-slate-200 transition-all hover:border-brand-indigo/30",
              insight.trend === 'up' && insight.title === 'Average Price' ? "bg-brand-indigo/5 border-brand-indigo/20" : "bg-white"
            )}>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">{insight.title}</p>
              <div className="flex items-end justify-between">
                <h4 className="text-2xl font-bold text-slate-900">{insight.value}</h4>
                <div className={cn(
                  "flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full",
                  insight.trend === 'up' ? "bg-brand-emerald/10 text-brand-emerald" : "bg-red-50 text-red-500"
                )}>
                  {insight.trend === 'up' ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  {insight.change}
                </div>
              </div>
              <p className="text-[10px] text-slate-400 mt-1 font-medium">vs last month</p>
            </div>
          ))}
        </div>
      </aside>
    </div>
  )
}
