'use client'

import React, { useState, useEffect, useMemo, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Image from 'next/image'
import { Search, Filter, MoreVertical, ExternalLink, Image as ImageIcon, CheckCircle2, Clock, Trash2, ArrowUpRight, Edit2, Loader2, Plus, Save } from 'lucide-react'
import { cn } from '@/lib/utils'
import Drawer from '@/components/ui/Drawer'
import { createClient } from '@/lib/supabase'

const TAB_CONFIG = [
  { id: 'all', label: 'All', count: 0 },
  { id: 'active', label: 'Active', count: 0 },
  { id: 'in-progress', label: 'In Progress', count: 0 },
  { id: 'wholesale', label: 'Wholesale', count: 0 },
  { id: 'without-images', label: 'Without Images', count: 0 },
]

const PLACEHOLDER_IMAGES = [
  'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&q=80&w=400',
  'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&q=80&w=400',
  'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&q=80&w=400',
  'https://images.unsplash.com/photo-1583121274602-3e2820c69888?auto=format&fit=crop&q=80&w=400',
  'https://images.unsplash.com/photo-1542281286-9e0a16bb7366?auto=format&fit=crop&q=80&w=400'
]

function InventoryContent() {
  const supabase = createClient()
  const searchParams = useSearchParams()
  const initialSearch = searchParams.get('search') || ''
  
  const [items, setItems] = useState<any[]>([])
  const [activeTab, setActiveTab] = useState('all')
  const [searchQuery, setSearchQuery] = useState(initialSearch)
  const [loading, setLoading] = useState(true)
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [editingItem, setEditingItem] = useState<any>(null)
  const [formData, setFormData] = useState({ make: '', model: '', exterior_color: '', mileage: '', price: '' })

  const fetchVehicles = async () => {
    setLoading(true)
    const { data, error } = await supabase
      .from('vehicles')
      .select('*, vehicle_listings(price, mileage), vehicle_images(url)')
      .limit(100)

    if (data) {
      // Flatten data for UI
      const mapped = data.map((v: any) => ({
        ...v,
        price: v.vehicle_listings?.[0]?.price || 0,
        mileage: v.vehicle_listings?.[0]?.mileage || 0,
        image_url: v.vehicle_images?.[0]?.url || 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&q=80&w=400'
      }))
      setItems(mapped)
    }
    setLoading(false)
  }

  useEffect(() => {
    fetchVehicles()
  }, [])

  useEffect(() => {
    const s = searchParams.get('search')
    if (s !== null) {
      setSearchQuery(s)
    }
  }, [searchParams])

  const counts = useMemo(() => {
    return {
      all: items.length,
      active: items.filter(i => i.status === 'active' || !i.status).length,
      'in-progress': items.filter(i => i.status === 'in-progress').length,
      wholesale: items.filter(i => i.status === 'wholesale').length,
      'without-images': items.filter(i => !i.image_url || i.image_url.includes('placeholder')).length,
    }
  }, [items])

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const matchesSearch = 
        item.make?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.model?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.vin?.toLowerCase().includes(searchQuery.toLowerCase())
      
      const matchesTab = 
        activeTab === 'all' ||
        (activeTab === 'active' && (item.status === 'active' || !item.status)) ||
        (activeTab === 'in-progress' && item.status === 'in-progress') ||
        (activeTab === 'wholesale' && item.status === 'wholesale') ||
        (activeTab === 'without-images' && (!item.image_url || item.image_url.includes('placeholder')))

      return matchesSearch && matchesTab
    })
  }, [items, activeTab, searchQuery])

  const handleSyndicate = async (vehicleId: string, platform: string) => {
    // Immediate UI feedback (Optimistic Update)
    setItems(prev => prev.map(item => {
      if (item.id === vehicleId) {
        const syndicated = item.syndicated_to || []
        if (syndicated.includes(platform)) {
          return { ...item, syndicated_to: syndicated.filter((p: string) => p !== platform) }
        } else {
          return { ...item, syndicated_to: [...syndicated, platform] }
        }
      }
      return item
    }))

    try {
      const res = await fetch('/api/syndicate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vehicle_id: vehicleId, platform })
      })
      const data = await res.json()
      // We keep the optimistic update unless there's a serious error
    } catch (error) {
      console.error('Syndication error:', error)
    }
  }

  const handleDelete = async (id: string) => {
    setItems(items.filter(item => item.id !== id))
    setOpenDropdownId(null)
    await supabase.from('vehicles').delete().eq('id', id)
  }

  const handleEdit = (item: any) => {
    setEditingItem(item)
    setFormData({ 
      make: item.make || '', 
      model: item.model || '', 
      exterior_color: item.exterior_color || '', 
      mileage: item.mileage ? item.mileage.toString() : '', 
      price: item.price ? item.price.toString() : '' 
    })
    setIsDrawerOpen(true)
    setOpenDropdownId(null)
  }

  const handleAddNew = () => {
    setEditingItem(null)
    setFormData({ make: '', model: '', exterior_color: 'Black', mileage: '', price: '' })
    setIsDrawerOpen(true)
  }

  const handleSave = async () => {
    setIsDrawerOpen(false)
    const payload = {
      make: formData.make,
      model: formData.model,
      exterior_color: formData.exterior_color,
      mileage: parseInt(formData.mileage.replace(/,/g, '')) || 0,
      price: parseFloat(formData.price.replace(/[$,]/g, '')) || 0,
      status: 'active'
    }

    if (editingItem) {
      setItems(items.map(item => item.id === editingItem.id ? { ...item, ...payload } : item))
      await supabase.from('vehicles').update(payload).eq('id', editingItem.id)
    } else {
      const { data } = await supabase.from('vehicles').insert([payload]).select().single()
      if (data) {
        setItems([data, ...items])
      }
    }
  }

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (!(e.target as Element).closest('.actions-dropdown')) {
        setOpenDropdownId(null)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <div className="p-8 bg-slate-50 min-h-screen">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Inventory Management</h1>
          <p className="text-slate-500 font-medium">Manage your vehicle listings across platforms</p>
        </div>
        <button 
          onClick={handleAddNew}
          className="bg-brand-indigo text-white px-6 py-3 rounded-xl font-bold text-sm shadow-lg shadow-brand-indigo/20 flex items-center gap-2 hover:bg-brand-indigo/90 transition-all"
        >
          <ImageIcon className="w-4 h-4" />
          Add New Vehicle
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {TAB_CONFIG.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "px-4 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2 whitespace-nowrap",
                  activeTab === tab.id 
                    ? "bg-brand-indigo/10 text-brand-indigo" 
                    : "text-slate-400 hover:text-slate-600 hover:bg-slate-50"
                )}
              >
                {tab.label}
                <span className={cn(
                  "w-5 h-5 rounded-full flex items-center justify-center text-[10px]",
                  activeTab === tab.id ? "bg-brand-indigo text-white" : "bg-slate-100 text-slate-500"
                )}>
                  {counts[tab.id as keyof typeof counts] || 0}
                </span>
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="Search inventory..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm w-full md:w-80 focus:outline-none focus:ring-2 focus:ring-brand-indigo/20 focus:bg-white transition-all"
            />
          </div>
        </div>

        <div className="overflow-x-auto min-h-[400px] relative">
          {loading && (
            <div className="absolute inset-0 bg-white/60 backdrop-blur-[2px] z-10 flex items-center justify-center">
              <Loader2 className="w-8 h-8 text-brand-indigo animate-spin" />
            </div>
          )}
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100">
                <th className="px-6 py-4 font-bold">Vehicle</th>
                <th className="px-6 py-4 font-bold">Color</th>
                <th className="px-6 py-4 font-bold">Mileage</th>
                <th className="px-6 py-4 font-bold">Price</th>
                <th className="px-6 py-4 font-bold">Comparison</th>
                <th className="px-6 py-4 font-bold">Status</th>
                <th className="px-6 py-4 font-bold">Days/Drives</th>
                <th className="px-6 py-4 font-bold">Platforms</th>
                <th className="px-6 py-4 font-bold"></th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.map((item) => (
                <tr key={item.id} className="border-b border-slate-50 hover:bg-slate-50/50 transition-all group">
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-12 bg-slate-100 rounded-lg overflow-hidden relative border border-slate-200">
                        {item.image_url ? (
                          <Image 
                            src={item.image_url} 
                            alt={`${item.make} ${item.model}`} 
                            fill 
                            className="object-cover"
                          />
                        ) : (
                          <div className="absolute inset-0 flex items-center justify-center">
                             <ImageIcon className="w-6 h-6 text-slate-300" />
                          </div>
                        )}
                      </div>
                      <div className="max-w-[300px]">
                        <p className="text-sm font-bold text-slate-900 group-hover:text-brand-indigo transition-all line-clamp-2">{item.year} {item.make} {item.model}</p>
                        <p className="text-[10px] text-slate-500 font-medium truncate">VIN: {item.vin?.substring(0,8) || 'N/A'}... | STOCK: {item.stock_number || 'N/A'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        "w-4 h-4 rounded-full border border-slate-200",
                        item.exterior_color === 'Blue' ? 'bg-blue-600' : 
                        item.exterior_color === 'Black' ? 'bg-slate-900' : 
                        item.exterior_color === 'White' ? 'bg-white' : 
                        item.exterior_color === 'Red' ? 'bg-red-600' : 
                        item.exterior_color === 'Silver' ? 'bg-slate-300' : 'bg-slate-400'
                      )}></div>
                      <span className="text-sm font-medium text-slate-600">{item.exterior_color || 'Unknown'}</span>
                    </div>
                  </td>
                  <td className="px-6 py-5 text-sm font-medium text-slate-600">{item.mileage?.toLocaleString() || 0} mi</td>
                  <td className="px-6 py-5 text-sm font-bold text-slate-900">${item.price?.toLocaleString() || 0}</td>
                  <td className="px-6 py-5">
                    <span className={cn(
                      "px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider",
                      item.price > 20000 ? "bg-brand-amber/10 text-brand-amber" : "bg-brand-emerald/10 text-brand-emerald"
                    )}>
                      {item.price > 20000 ? 'HIGH' : 'OK'}
                    </span>
                  </td>
                  <td className="px-6 py-5">
                    <span className="flex items-center gap-1 text-[10px] font-bold text-brand-emerald bg-brand-emerald/5 px-2 py-1 rounded-full w-fit">
                      <CheckCircle2 className="w-3 h-3" />
                      {item.status || 'Active'}
                    </span>
                  </td>
                  <td className="px-6 py-5">
                    <div>
                      <p className="text-sm font-bold text-slate-900">3 days</p>
                      <p className="text-[10px] text-slate-500 font-medium">1 test drive</p>
                    </div>
                  </td>
                  <td className="px-6 py-5">
                    <div className="flex items-center gap-1">
                      {[
                        { id: 'fb', label: 'F', color: 'bg-blue-600' },
                        { id: 'at', label: 'A', color: 'bg-orange-500' },
                        { id: 'cg', label: 'G', color: 'bg-emerald-500' }
                      ].map((p) => {
                        const isSynced = item.syndicated_to?.includes(p.id)

                        return (
                          <div 
                            key={p.id} 
                            onClick={() => handleSyndicate(item.id, p.id)}
                            className={cn(
                              "w-6 h-6 rounded-md flex items-center justify-center text-[8px] font-black uppercase transition-all cursor-pointer border hover:scale-110",
                              isSynced ? `${p.color} border-transparent text-white shadow-md` : "bg-white border-slate-200 text-slate-300"
                            )}
                            title={`Syndicate to ${p.id.toUpperCase()}`}
                          >
                            {p.label}
                          </div>
                        )
                      })}
                    </div>
                  </td>
                  <td className="px-6 py-5 text-right relative actions-dropdown">
                    <button 
                      onClick={() => setOpenDropdownId(openDropdownId === item.id ? null : item.id)}
                      className={cn(
                        "p-2 rounded-lg transition-all",
                        openDropdownId === item.id ? "bg-brand-indigo/10 text-brand-indigo" : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                      )}
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {openDropdownId === item.id && (
                      <div className="absolute right-6 top-14 w-40 bg-white border border-slate-200 shadow-xl shadow-slate-200/50 rounded-xl py-2 z-20 animate-in fade-in zoom-in-95 duration-100">
                        <button 
                          onClick={() => handleEdit(item)}
                          className="w-full px-4 py-2 text-left text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-brand-indigo flex items-center gap-2 transition-colors"
                        >
                          <Edit2 className="w-4 h-4" /> Edit Details
                        </button>
                        <button className="w-full px-4 py-2 text-left text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-brand-indigo flex items-center gap-2 transition-colors">
                          <ExternalLink className="w-4 h-4" /> View Listing
                        </button>
                        <div className="h-px bg-slate-100 my-1"></div>
                        <button 
                          onClick={() => handleDelete(item.id)}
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

      <Drawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        title={editingItem ? 'Edit Vehicle' : 'Add New Vehicle'}
      >
        <div className="space-y-6">
          <div className="flex gap-4">
            <div className="space-y-2 flex-1">
              <label className="text-sm font-bold text-slate-700">Make</label>
              <input 
                type="text" 
                value={formData.make}
                onChange={(e) => setFormData({...formData, make: e.target.value})}
                placeholder="e.g. Honda" 
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-indigo/20 font-medium"
              />
            </div>
            <div className="space-y-2 flex-1">
              <label className="text-sm font-bold text-slate-700">Model</label>
              <input 
                type="text" 
                value={formData.model}
                onChange={(e) => setFormData({...formData, model: e.target.value})}
                placeholder="e.g. Accord" 
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-indigo/20 font-medium"
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">Color</label>
            <input 
              type="text" 
              value={formData.exterior_color}
              onChange={(e) => setFormData({...formData, exterior_color: e.target.value})}
              placeholder="e.g. Black" 
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-indigo/20 font-medium"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">Mileage</label>
            <input 
              type="text" 
              value={formData.mileage}
              onChange={(e) => setFormData({...formData, mileage: e.target.value})}
              placeholder="e.g. 15,000 mi" 
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-indigo/20 font-medium"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-bold text-slate-700">Price</label>
            <input 
              type="text" 
              value={formData.price}
              onChange={(e) => setFormData({...formData, price: e.target.value})}
              placeholder="e.g. $25,000" 
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-indigo/20 font-medium"
            />
          </div>
          <button 
            onClick={handleSave}
            className="w-full py-4 bg-brand-indigo text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-brand-indigo/90 transition-all shadow-lg shadow-brand-indigo/20"
          >
            <Save className="w-5 h-5" />
            {editingItem ? 'Save Changes' : 'Add Vehicle'}
          </button>
        </div>
      </Drawer>
    </div>
  )
}

export default function InventoryPage() {
  return (
    <Suspense fallback={<div className="p-8 flex items-center justify-center"><Loader2 className="w-8 h-8 text-brand-indigo animate-spin" /></div>}>
      <InventoryContent />
    </Suspense>
  )
}
