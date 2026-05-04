'use client'

import React, { useState, useEffect } from 'react'
import { ReceiptText, Plus, Search, Filter, MoreVertical, PenLine, FileText, Trash2, Loader2, CheckCircle2 } from 'lucide-react'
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
    const { data, error } = await supabase.from('recon_costs').select('*, vehicles(make, model, year, stock_number)').order('created_at', { ascending: false })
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

  return (
    <div className="p-8 bg-slate-50 min-h-screen">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Cost Entry & Recon</h1>
          <p className="text-slate-500 font-medium">Track vehicle reconditioning and operational costs</p>
        </div>
        <button 
          onClick={() => setIsDrawerOpen(true)}
          className="bg-brand-indigo text-white px-6 py-3 rounded-xl font-bold text-sm shadow-lg shadow-brand-indigo/20 flex items-center gap-2 hover:bg-brand-indigo/90 transition-all"
        >
          <Plus className="w-4 h-4" />
          Add Recon Cost
        </button>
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
                    <tr key={cost.id} className="border-b border-slate-50 hover:bg-slate-50 transition-all">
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
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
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
