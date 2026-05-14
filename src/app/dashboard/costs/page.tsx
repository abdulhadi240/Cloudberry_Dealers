'use client'

import React, { useState, useEffect } from 'react'
import { Plus, Search, Filter, MoreVertical, PenLine, FileText, Trash2, Loader2, CheckCircle2, DollarSign, Clock, Car } from 'lucide-react'
import Drawer from '@/components/ui/Drawer'
import ReconForm from '@/components/costs/ReconForm'
import { cn } from '@/lib/utils'

import { createClient } from '@/lib/supabase'

export default function CostsPage() {
  const supabase = createClient()
  const [items, setItems] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [openDropdownId, setOpenDropdownId] = useState<number | null>(null)
  
  const fetchCosts = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }

    // Step 1 — get listing_ids for this user
    const { data: imports } = await supabase
      .from('user_vehicle_imports')
      .select('listing_id')
      .eq('user_id', user.id)

    const listingIds = (imports ?? []).map((i: any) => i.listing_id).filter(Boolean) as string[]

    // Step 2 — resolve listing_ids → vehicle_ids
    const { data: listingData } = await supabase
      .from('vehicle_listings')
      .select('vehicle_id')
      .in('id', listingIds)

    const vehicleIds = (listingData ?? []).map((l: any) => l.vehicle_id).filter(Boolean) as string[]

    if (vehicleIds.length === 0) { setItems([]); setLoading(false); return }

    const { data, error } = await supabase
      .from('recon_costs')
      .select('*, vehicles(make, model, year, stock_number)')
      .in('vehicle_id', vehicleIds)
      .order('created_at', { ascending: false })

    if (data && !error) {
      setItems(data.map((c: any) => ({
        id: c.id,
        vehicle: c.vehicles ? `${c.vehicles.year} ${c.vehicles.make} ${c.vehicles.model}` : 'Unknown Vehicle',
        stock: c.vehicles ? c.vehicles.stock_number : 'N/A',
        date: new Date(c.created_at).toLocaleDateString(),
        vendor: c.vendor || 'Unknown',
        amount: c.amount,
        category: c.category || 'Reconditioning',
        status: c.status
      })))
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchCosts()
  }, [])

  const filteredItems = React.useMemo(() => {
    return items.filter(item => 
      item.vehicle.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.stock?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.vendor?.toLowerCase().includes(searchQuery.toLowerCase())
    )
  }, [items, searchQuery])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as Element).closest('.costs-dropdown')) {
        setOpenDropdownId(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleExportCSV = () => {
    const headers = ['Vehicle', 'Stock', 'Date', 'Vendor', 'Amount', 'Category', 'Status']
    const csvContent = [
      headers.join(','),
      ...items.map(c => `"${c.vehicle}","${c.stock}","${c.date}","${c.vendor}",${c.amount},"${c.category}","${c.status}"`)
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `recon_costs_export_${new Date().toISOString().split('T')[0]}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleDelete = async (id: string) => {
    setItems(items.filter(item => item.id !== id))
    setOpenDropdownId(null)
    await supabase.from('recon_costs').delete().eq('id', id)
  }

  const handleMarkPaid = async (id: string) => {
    setItems(items.map(item => item.id === id ? { ...item, status: 'Paid' } : item))
    setOpenDropdownId(null)
    await supabase.from('recon_costs').update({ status: 'Paid' }).eq('id', id)
  }

  // ── Stat computations ──────────────────────────────────────────────────────
  const totalSpend   = items.reduce((s, c) => s + (c.amount || 0), 0)
  const pendingAmt   = items.filter(c => c.status !== 'Paid').reduce((s, c) => s + (c.amount || 0), 0)
  const paidAmt      = items.filter(c => c.status === 'Paid').reduce((s, c) => s + (c.amount || 0), 0)
  const uniqueVehicles = new Set(items.map(c => c.vehicle)).size
  const avgPerVehicle  = uniqueVehicles > 0 ? Math.round(totalSpend / uniqueVehicles) : 0

  const STAT_CARDS = [
    { title: 'Total Recon Spend',  value: `$${totalSpend.toLocaleString()}`,      icon: DollarSign,  color: 'indigo' },
    { title: 'Pending',            value: `$${pendingAmt.toLocaleString()}`,       icon: Clock,       color: 'amber'  },
    { title: 'Paid',               value: `$${paidAmt.toLocaleString()}`,          icon: CheckCircle2,color: 'emerald'},
    { title: 'Avg Per Vehicle',    value: `$${avgPerVehicle.toLocaleString()}`,    icon: Car,         color: 'indigo' },
  ] as const

  const colorMap = {
    indigo:  { bg: 'bg-indigo-50',  text: 'text-indigo-600'  },
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600' },
    amber:   { bg: 'bg-amber-50',   text: 'text-amber-600'   },
  }

  return (
    <div className="p-8 bg-slate-50 min-h-screen cb-slide-up">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Cost Entry & Recon</h1>
          <p className="text-slate-500 font-medium">Track vehicle reconditioning and operational costs</p>
        </div>
        <button
          onClick={() => setIsDrawerOpen(true)}
          className="bg-brand-indigo text-white px-6 py-3 rounded-xl font-bold text-sm shadow-lg shadow-brand-indigo/20 flex items-center gap-2 hover:bg-brand-indigo/90 hover:shadow-xl hover:-translate-y-0.5 active:scale-95 transition-all duration-200"
        >
          <Plus className="w-4 h-4" />
          Add Recon Cost
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8 cb-stagger">
        {STAT_CARDS.map(card => (
          <div key={card.title} className="cb-slide-up cb-card bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center mb-3', colorMap[card.color].bg, colorMap[card.color].text)}>
              <card.icon className="w-5 h-5" />
            </div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{card.title}</p>
            {loading
              ? <div className="h-6 w-20 bg-slate-100 animate-pulse rounded" />
              : <p className="text-xl font-bold text-slate-900">{card.value}</p>
            }
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Search by VIN or Stock..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm w-full focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
                />
              </div>
              <button className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-lg ml-4 transition-all">
                <Filter className="w-5 h-5" />
              </button>
            </div>
            
            <div className="overflow-x-auto min-h-[300px] relative">
              {loading && (
                <div className="absolute inset-0 bg-white/60 backdrop-blur-[2px] z-10 flex items-center justify-center">
                  <Loader2 className="w-8 h-8 text-brand-indigo animate-spin" />
                </div>
              )}
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100">
                    <th className="px-6 py-4">Vehicle / Stock</th>
                    <th className="px-6 py-4">Vendor</th>
                    <th className="px-6 py-4">Amount</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4"></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((cost) => (
                    <tr key={cost.id} className="border-b border-slate-50 hover:bg-indigo-50/30 hover:shadow-[inset_0_0_0_1px_rgba(99,102,241,0.07)] transition-all duration-150 cursor-default">
                      <td className="px-6 py-4">
                        <p className="text-sm font-bold text-slate-900">{cost.vehicle}</p>
                        <p className="text-[10px] text-slate-500 font-medium">{cost.stock} • {cost.date}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className="text-sm font-medium text-slate-600">{cost.vendor}</p>
                        <p className="text-[10px] text-slate-400 font-medium">{cost.category}</p>
                      </td>
                      <td className="px-6 py-4">
                        <span className="text-sm font-bold text-slate-900">${cost.amount}</span>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                          cost.status === 'Paid' ? 'bg-brand-emerald/10 text-brand-emerald' : 'bg-brand-amber/10 text-brand-amber'
                        }`}>
                          {cost.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right relative costs-dropdown">
                        <button 
                          onClick={() => setOpenDropdownId(openDropdownId === cost.id ? null : cost.id)}
                          className={cn(
                            "p-2 rounded-lg transition-all",
                            openDropdownId === cost.id ? "bg-brand-indigo/10 text-brand-indigo" : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                          )}
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {openDropdownId === cost.id && (
                          <div className="absolute right-6 top-10 w-36 bg-white border border-slate-200 shadow-xl shadow-slate-200/50 rounded-xl py-2 z-20 animate-in fade-in zoom-in-95 duration-100">
                            <button className="w-full px-4 py-2 text-left text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-brand-indigo flex items-center gap-2 transition-colors">
                              <PenLine className="w-4 h-4" /> Edit
                            </button>
                            <button 
                              onClick={() => handleMarkPaid(cost.id)}
                              className="w-full px-4 py-2 text-left text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-brand-indigo flex items-center gap-2 transition-colors"
                            >
                              <CheckCircle2 className="w-4 h-4" /> Mark Paid
                            </button>
                            <div className="h-px bg-slate-100 my-1"></div>
                            <button 
                              onClick={() => handleDelete(cost.id)}
                              className="w-full px-4 py-2 text-left text-sm font-medium text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" /> Delete
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="cb-fade-in bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow duration-200" style={{ animationDelay: '250ms' }}>
            <h3 className="font-bold text-slate-900 mb-4">Cost Summary</h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-slate-500">Total Recon This Month</span>
                <span className="text-lg font-bold text-slate-900">${items.reduce((acc, curr) => acc + (curr.amount || 0), 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-slate-500">Average Per Vehicle</span>
                <span className="text-lg font-bold text-slate-900">${items.length > 0 ? Math.round(items.reduce((acc, curr) => acc + (curr.amount || 0), 0) / items.length).toLocaleString() : 0}</span>
              </div>
              <div className="pt-4 border-t border-slate-100">
                <button 
                  onClick={handleExportCSV}
                  className="w-full py-3 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold rounded-xl transition-all flex items-center justify-center gap-2"
                >
                  <FileText className="w-4 h-4" />
                  Export Report (CSV)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Drawer 
        isOpen={isDrawerOpen} 
        onClose={() => setIsDrawerOpen(false)} 
        title="Add Recon Cost"
      >
        <ReconForm onSuccess={() => {
          setIsDrawerOpen(false)
          fetchCosts()
        }} />
      </Drawer>
    </div>
  )
}
