'use client'

import React, { useState } from 'react'
import { Zap, Plus, Trash2, Calculator, Info } from 'lucide-react'

import { createClient } from '@/lib/supabase'

export default function ReconForm({ onSuccess }: { onSuccess?: () => void }) {
  const supabase = createClient()
  const [vin, setVin] = useState('')
  const [vehicle, setVehicle] = useState<any>(null)
  const [items, setItems] = useState<{label: string, cost: number, vendor: string}[]>([])
  
  const [newItem, setNewItem] = useState({ label: '', cost: '', vendor: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleDecode = async () => {
    setLoading(true)
    setError('')
    const { data, error } = await supabase.from('vehicles').select('*').eq('vin', vin).single()
    if (data) {
      setVehicle(data)
    } else {
      setError('Vehicle not found. Please check the VIN.')
    }
    setLoading(false)
  }

  const handleAddItem = () => {
    if (newItem.label && newItem.cost && newItem.vendor) {
      setItems([...items, { label: newItem.label, cost: parseFloat(newItem.cost), vendor: newItem.vendor }])
      setNewItem({ label: '', cost: '', vendor: '' })
    }
  }

  const handleSaveAll = async () => {
    if (!vehicle || items.length === 0) return
    setLoading(true)
    
    const payloads = items.map(item => ({
      vehicle_id: vehicle.id,
      description: item.label,
      vendor: item.vendor,
      amount: item.cost,
      category: 'Reconditioning',
      status: 'Pending'
    }))

    const { error } = await supabase.from('recon_costs').insert(payloads)
    setLoading(false)
    if (!error && onSuccess) {
      onSuccess()
    } else if (error) {
      setError(error.message)
    }
  }

  const totalRecon = items.reduce((acc, item) => acc + item.cost, 0)
  const purchasePrice = vehicle?.price || 0
  const totalCost = purchasePrice + totalRecon
  const suggestedSalePrice = totalCost * 1.15

  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Vehicle Lookup</h3>
        <div className="flex gap-2">
          <input 
            type="text" 
            placeholder="Enter exact VIN" 
            value={vin}
            onChange={(e) => setVin(e.target.value)}
            className="flex-1 px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-indigo/20"
          />
          <button 
            onClick={handleDecode}
            disabled={loading || !vin}
            className="bg-brand-indigo text-white px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 disabled:opacity-50"
          >
            <Zap className="w-4 h-4 fill-white" />
            Decode
          </button>
        </div>
        {error && <p className="text-xs text-red-500 font-medium">{error}</p>}
        {vehicle && (
          <div className="p-3 bg-brand-emerald/10 border border-brand-emerald/20 rounded-xl">
            <p className="text-sm font-bold text-slate-900">{vehicle.year} {vehicle.make} {vehicle.model}</p>
            <p className="text-xs text-slate-500 font-medium">Stock: {vehicle.stock_number || 'N/A'}</p>
          </div>
        )}
      </div>

      <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
        <div className="flex justify-between items-center mb-4">
          <h4 className="text-xs font-bold text-slate-900">Line Items</h4>
        </div>

        <div className="flex gap-2 mb-4">
          <input type="text" placeholder="Description" value={newItem.label} onChange={(e) => setNewItem({...newItem, label: e.target.value})} className="flex-[2] px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs" />
          <input type="text" placeholder="Vendor" value={newItem.vendor} onChange={(e) => setNewItem({...newItem, vendor: e.target.value})} className="flex-[1.5] px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs" />
          <input type="number" placeholder="Cost $" value={newItem.cost} onChange={(e) => setNewItem({...newItem, cost: e.target.value})} className="flex-[1] px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs" />
          <button onClick={handleAddItem} className="p-2 bg-slate-100 text-brand-indigo rounded-lg hover:bg-brand-indigo hover:text-white transition-all"><Plus className="w-4 h-4" /></button>
        </div>

        <div className="space-y-3">
          {items.map((item, index) => (
            <div key={index} className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-100 shadow-sm">
              <div>
                <p className="text-sm font-bold text-slate-900">{item.label}</p>
                <p className="text-[10px] text-slate-500 font-medium">{item.vendor}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-brand-indigo">${item.cost}</span>
                <button onClick={() => setItems(items.filter((_, i) => i !== index))} className="p-1.5 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4 pt-4 border-t border-slate-100">
        <div className="flex justify-between text-sm">
          <span className="font-medium text-slate-500">Purchase Price</span>
          <span className="font-bold text-slate-900">${purchasePrice.toLocaleString()}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="font-medium text-slate-500">Total Recon Cost</span>
          <span className="font-bold text-slate-900">${totalRecon.toLocaleString()}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="font-medium text-slate-500">Floor Plan Interest (15 days @ 12%)</span>
          <span className="font-bold text-slate-900">$0.00</span>
        </div>
        
        <div className="p-4 bg-brand-indigo/5 rounded-2xl border border-brand-indigo/10">
          <div className="flex justify-between items-center mb-1">
            <span className="text-xs font-bold text-brand-indigo uppercase tracking-wider">Total Cost</span>
            <span className="text-xl font-black text-brand-indigo">${totalCost.toLocaleString()}</span>
          </div>
        </div>

        <div className="p-6 bg-brand-emerald/5 rounded-2xl border border-brand-emerald/10 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-all">
            <Calculator className="w-12 h-12 text-brand-emerald" />
          </div>
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold text-brand-emerald uppercase tracking-wider">Suggested Sale Price (15% markup)</span>
              <Info className="w-3 h-3 text-brand-emerald/50" />
            </div>
            <div className="flex items-end justify-between">
              <h4 className="text-3xl font-black text-brand-emerald">${suggestedSalePrice.toLocaleString()}</h4>
              <div className="text-right">
                <p className="text-[10px] font-bold text-brand-emerald uppercase">Profit Margin</p>
                <p className="text-lg font-bold text-brand-emerald">$5,100</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <button 
        onClick={handleSaveAll}
        disabled={loading || !vehicle || items.length === 0}
        className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold shadow-xl shadow-slate-900/20 hover:bg-slate-800 transition-all disabled:opacity-50"
      >
        {loading ? 'Saving...' : 'Save Recon Details'}
      </button>
    </div>
  )
}
