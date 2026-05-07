'use client'

import React, { useState, useEffect, useMemo, Suspense, useRef } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Image from 'next/image'
import {
  Search, MoreVertical, ExternalLink, Image as ImageIcon,
  CheckCircle2, Trash2, Edit2, Loader2, Save,
  Car, TrendingUp, DollarSign, AlertCircle,
  ChevronDown, Check, SlidersHorizontal, X,
  ChevronLeft, ChevronRight,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import Drawer from '@/components/ui/Drawer'
import { createClient } from '@/lib/supabase'

// ── Constants ────────────────────────────────────────────────────────────────

const ITEMS_PER_PAGE = 50

const TAB_CONFIG = [
  { id: 'all',            label: 'All'            },
  { id: 'active',         label: 'Active'         },
  { id: 'sold',           label: 'Sold'           },
  { id: 'in-progress',    label: 'In Progress'    },
  { id: 'wholesale',      label: 'Wholesale'      },
  { id: 'without-images', label: 'Without Images' },
  { id: 'archived',       label: 'Archived'       },
]

const STATUS_OPTIONS = [
  { value: 'active',   label: 'Active',   pill: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'sold',     label: 'Sold',     pill: 'bg-blue-50 text-blue-700 border-blue-200'          },
  { value: 'archived', label: 'Archived', pill: 'bg-slate-100 text-slate-500 border-slate-200'      },
]

// ── Status inline dropdown ────────────────────────────────────────────────────

function StatusCell({
  status,
  onSelect,
}: {
  status: string
  onSelect: (s: string) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const cur = STATUS_OPTIONS.find(o => o.value === status) ?? STATUS_OPTIONS[0]

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  return (
    <div ref={ref} className="relative inline-block">
      <button
        onClick={e => { e.stopPropagation(); setOpen(o => !o) }}
        className={cn(
          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all hover:opacity-80',
          cur.pill,
        )}
      >
        {cur.label}
        <ChevronDown className="w-3 h-3 opacity-60" />
      </button>

      {open && (
        <div className="absolute top-8 left-0 z-30 bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/60 py-1.5 min-w-[130px]">
          {STATUS_OPTIONS.map(opt => (
            <button
              key={opt.value}
              onClick={e => { e.stopPropagation(); onSelect(opt.value); setOpen(false) }}
              className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
            >
              <span className={cn('w-2 h-2 rounded-full shrink-0',
                opt.value === 'active'   ? 'bg-emerald-500' :
                opt.value === 'sold'     ? 'bg-blue-500'    : 'bg-slate-400',
              )} />
              {opt.label}
              {opt.value === status && <Check className="w-3 h-3 ml-auto text-indigo-500" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

function InventoryContent() {
  const supabase     = createClient()
  const router       = useRouter()
  const searchParams = useSearchParams()

  // ── Data state ──────────────────────────────────────────────────────────────
  const [items,          setItems]          = useState<any[]>([])
  const [loading,        setLoading]        = useState(true)
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null)
  const [isDrawerOpen,   setIsDrawerOpen]   = useState(false)
  const [editingItem,    setEditingItem]    = useState<any>(null)
  const [formData,       setFormData]       = useState({ make: '', model: '', exterior_color: '', mileage: '', price: '' })

  // ── Filter/search/tab/page state ────────────────────────────────────────────
  const [activeTab,       setActiveTab]       = useState('all')
  const [searchQuery,     setSearchQuery]     = useState(searchParams.get('search') || '')
  const [showFilters,     setShowFilters]     = useState(false)
  const [filterMake,      setFilterMake]      = useState('')
  const [filterYearFrom,  setFilterYearFrom]  = useState('')
  const [filterYearTo,    setFilterYearTo]    = useState('')
  const [filterCondition, setFilterCondition] = useState<string[]>([])
  const [filterPriceMin,  setFilterPriceMin]  = useState('')
  const [filterPriceMax,  setFilterPriceMax]  = useState('')
  const [page,            setPage]            = useState(1)

  // ── Fetch ────────────────────────────────────────────────────────────────────
  const fetchVehicles = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }

    // Step 1 — get this user's listing_ids from the join table
    const { data: imports } = await supabase
      .from('user_vehicle_imports')
      .select('id, listing_id, status as import_status, posted_to_fb')
      .eq('user_id', user.id)

    const listingIds = (imports ?? []).map((i: any) => i.listing_id).filter(Boolean)
    if (!listingIds.length) { setItems([]); setLoading(false); return }

    // Step 2 — fetch vehicle data through vehicle_listings
    const { data } = await supabase
      .from('vehicle_listings')
      .select('id, price, mileage, vehicles(*, vehicle_images(url))')
      .in('id', listingIds)
      .limit(1000)

    if (data) {
      const metaById: Record<string, any> = {}
      ;(imports ?? []).forEach((i: any) => { metaById[i.listing_id] = i })

      setItems(
        data
          .map((listing: any) => {
            const vehicle = listing.vehicles
            if (!vehicle) return null
            const meta = metaById[listing.id] || {}
            return {
              ...vehicle,
              price:         listing.price   || 0,
              mileage:       listing.mileage || 0,
              image_url:     vehicle.vehicle_images?.[0]?.url || null,
              listing_id:    listing.id,
              import_id:     meta.id,
              import_status: meta.import_status,
              posted_to_fb:  meta.posted_to_fb,
            }
          })
          .filter(Boolean)
      )
    }
    setLoading(false)
  }

  useEffect(() => { fetchVehicles() }, [])

  useEffect(() => {
    const s = searchParams.get('search')
    if (s !== null) setSearchQuery(s)
  }, [searchParams])

  // Reset page on any filter change
  useEffect(() => { setPage(1) }, [activeTab, searchQuery, filterMake, filterYearFrom, filterYearTo, filterCondition, filterPriceMin, filterPriceMax])

  // ── Derived ──────────────────────────────────────────────────────────────────
  const uniqueMakes = useMemo(() =>
    [...new Set(items.map(i => i.make).filter(Boolean))].sort() as string[],
    [items],
  )

  const counts = useMemo(() => ({
    all:              items.filter(i => i.status !== 'archived').length,
    active:           items.filter(i => i.status === 'active' || !i.status).length,
    sold:             items.filter(i => i.status === 'sold').length,
    'in-progress':    items.filter(i => i.status === 'in-progress').length,
    wholesale:        items.filter(i => i.status === 'wholesale').length,
    'without-images': items.filter(i => !i.image_url && i.status !== 'archived').length,
    archived:         items.filter(i => i.status === 'archived').length,
  }), [items])

  const totalValue = useMemo(() => items.filter(i => i.status !== 'archived').reduce((s, i) => s + (i.price || 0), 0), [items])
  const avgPrice   = counts.all ? Math.round(totalValue / counts.all) : 0

  const filteredItems = useMemo(() => items.filter(item => {
    // Hide archived from all tabs except 'archived'
    if (activeTab !== 'archived' && item.status === 'archived') return false

    // Tab match
    if (activeTab === 'archived' && item.status !== 'archived') return false
    if (activeTab === 'active'         && item.status !== 'active'         && item.status != null) return false
    if (activeTab === 'sold'           && item.status !== 'sold')           return false
    if (activeTab === 'in-progress'    && item.status !== 'in-progress')    return false
    if (activeTab === 'wholesale'      && item.status !== 'wholesale')      return false
    if (activeTab === 'without-images' && item.image_url)                   return false

    // Search
    const q = searchQuery.toLowerCase()
    if (q) {
      const hit =
        item.make?.toLowerCase().includes(q)  ||
        item.model?.toLowerCase().includes(q) ||
        item.vin?.toLowerCase().includes(q)   ||
        item.stock_number?.toLowerCase().includes(q)
      if (!hit) return false
    }

    // Field filters
    if (filterMake && item.make !== filterMake) return false
    if (filterYearFrom && item.year && item.year < parseInt(filterYearFrom)) return false
    if (filterYearTo   && item.year && item.year > parseInt(filterYearTo))   return false
    if (filterCondition.length && !filterCondition.includes(item.condition ?? 'used')) return false
    if (filterPriceMin && item.price < parseFloat(filterPriceMin)) return false
    if (filterPriceMax && item.price > parseFloat(filterPriceMax)) return false

    return true
  }), [items, activeTab, searchQuery, filterMake, filterYearFrom, filterYearTo, filterCondition, filterPriceMin, filterPriceMax])

  const totalPages     = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE))
  const paginatedItems = useMemo(() => {
    const start = (page - 1) * ITEMS_PER_PAGE
    return filteredItems.slice(start, start + ITEMS_PER_PAGE)
  }, [filteredItems, page])

  const activeFilterCount = [filterMake, filterYearFrom, filterYearTo, filterPriceMin, filterPriceMax].filter(Boolean).length + filterCondition.length

  // ── Handlers ─────────────────────────────────────────────────────────────────
  const handleStatusUpdate = async (vehicleId: string, status: string) => {
    setItems(prev => prev.map(i => i.id === vehicleId ? { ...i, status } : i))
    await supabase.from('vehicles').update({ status }).eq('id', vehicleId)
  }

  const handleEdit = (item: any) => {
    setEditingItem(item)
    setFormData({
      make:           item.make           || '',
      model:          item.model          || '',
      exterior_color: item.exterior_color || '',
      mileage:        item.mileage        ? item.mileage.toString() : '',
      price:          item.price          ? item.price.toString()   : '',
    })
    setIsDrawerOpen(true)
    setOpenDropdownId(null)
  }

  const handleSave = async () => {
    setIsDrawerOpen(false)
    const payload = { make: formData.make, model: formData.model, exterior_color: formData.exterior_color }
    if (editingItem) {
      setItems(prev => prev.map(i => i.id === editingItem.id ? { ...i, ...payload } : i))
      await supabase.from('vehicles').update(payload).eq('id', editingItem.id)
    }
  }

  const handleDelete = async (id: string) => {
    setItems(prev => prev.filter(i => i.id !== id))
    setOpenDropdownId(null)
    await supabase.from('vehicles').delete().eq('id', id)
  }

  const clearFilters = () => {
    setFilterMake(''); setFilterYearFrom(''); setFilterYearTo('')
    setFilterCondition([]); setFilterPriceMin(''); setFilterPriceMax('')
  }

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!(e.target as Element).closest('.actions-dropdown')) setOpenDropdownId(null)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // ── Stat cards ────────────────────────────────────────────────────────────────
  const stats = [
    { label: 'Total Active',   value: counts.all,                            sub: 'in inventory',    Icon: Car,          bg: 'bg-indigo-50',  ic: 'text-indigo-500'  },
    { label: 'Active Listings',value: counts.active,                         sub: 'currently live',  Icon: CheckCircle2, bg: 'bg-emerald-50', ic: 'text-emerald-500' },
    { label: 'Sold',           value: counts.sold,                           sub: 'this cycle',      Icon: TrendingUp,   bg: 'bg-blue-50',    ic: 'text-blue-500'    },
    { label: 'Fleet Value',    value: `$${(totalValue / 1000).toFixed(0)}k`, sub: 'total value',     Icon: DollarSign,   bg: 'bg-amber-50',   ic: 'text-amber-500'   },
    { label: 'Need Photos',    value: counts['without-images'],              sub: 'missing images',  Icon: AlertCircle,  bg: 'bg-rose-50',    ic: 'text-rose-500'    },
  ]

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="p-8 bg-slate-50 min-h-screen">

      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Inventory</h1>
          <p className="text-slate-500 text-sm mt-0.5">Manage your vehicle listings across platforms</p>
        </div>
        <button
          onClick={() => router.push('/dashboard/inventory/new')}
          className="bg-indigo-600 text-white px-5 py-2.5 rounded-xl font-bold text-sm shadow-md shadow-indigo-200 flex items-center gap-2 hover:bg-indigo-700 transition-all"
        >
          <Car className="w-4 h-4" /> Add New Vehicle
        </button>
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
        {stats.map(s => (
          <div key={s.label} className="bg-white rounded-2xl border border-slate-200 p-5 flex items-start justify-between shadow-sm">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">{s.label}</p>
              <p className="text-2xl font-black text-slate-900 leading-none">{s.value}</p>
              <p className="text-[11px] text-slate-400 mt-1">{s.sub}</p>
            </div>
            <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center shrink-0', s.bg)}>
              <s.Icon className={cn('w-4 h-4', s.ic)} />
            </div>
          </div>
        ))}
      </div>

      {/* Table card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">

        {/* Tabs + search + filter toggle */}
        <div className="p-5 border-b border-slate-100 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            {/* Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {TAB_CONFIG.map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap',
                    activeTab === tab.id
                      ? 'bg-indigo-50 text-indigo-600'
                      : 'text-slate-400 hover:text-slate-600 hover:bg-slate-50',
                  )}
                >
                  {tab.label}
                  <span className={cn(
                    'min-w-[16px] h-4 px-1 rounded-full text-[9px] font-black flex items-center justify-center',
                    activeTab === tab.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500',
                  )}>
                    {counts[tab.id as keyof typeof counts] ?? 0}
                  </span>
                </button>
              ))}
            </div>

            {/* Search + filter toggle */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search make, model, VIN…"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="pl-8 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm w-56 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:bg-white transition-all"
                />
              </div>
              <button
                onClick={() => setShowFilters(f => !f)}
                className={cn(
                  'flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-sm font-bold transition-all',
                  showFilters || activeFilterCount > 0
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-600'
                    : 'border-slate-200 text-slate-500 hover:bg-slate-50',
                )}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-indigo-600 text-white text-[9px] font-black flex items-center justify-center">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Expandable filter bar */}
          {showFilters && (
            <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-3 items-end">
              {/* Make */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Make</label>
                <div className="relative">
                  <select
                    value={filterMake}
                    onChange={e => setFilterMake(e.target.value)}
                    className="appearance-none pl-3 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 w-36"
                  >
                    <option value="">All Makes</option>
                    {uniqueMakes.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                </div>
              </div>

              {/* Year range */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Year</label>
                <div className="flex items-center gap-1.5">
                  <input type="number" value={filterYearFrom} onChange={e => setFilterYearFrom(e.target.value)} placeholder="From" className="w-20 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
                  <span className="text-slate-300 text-xs">–</span>
                  <input type="number" value={filterYearTo}   onChange={e => setFilterYearTo(e.target.value)}   placeholder="To"   className="w-20 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
                </div>
              </div>

              {/* Condition chips */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Condition</label>
                <div className="flex items-center gap-1.5">
                  {[{ v: 'new', l: 'New' }, { v: 'used', l: 'Used' }, { v: 'cpo', l: 'CPO' }].map(c => (
                    <button
                      key={c.v}
                      onClick={() => setFilterCondition(prev =>
                        prev.includes(c.v) ? prev.filter(x => x !== c.v) : [...prev, c.v],
                      )}
                      className={cn(
                        'px-3 py-2 rounded-xl text-xs font-bold border transition-all',
                        filterCondition.includes(c.v)
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300',
                      )}
                    >
                      {c.l}
                    </button>
                  ))}
                </div>
              </div>

              {/* Price range */}
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Price</label>
                <div className="flex items-center gap-1.5">
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">$</span>
                    <input type="number" value={filterPriceMin} onChange={e => setFilterPriceMin(e.target.value)} placeholder="Min" className="w-24 pl-6 pr-2 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
                  </div>
                  <span className="text-slate-300 text-xs">–</span>
                  <div className="relative">
                    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs">$</span>
                    <input type="number" value={filterPriceMax} onChange={e => setFilterPriceMax(e.target.value)} placeholder="Max" className="w-24 pl-6 pr-2 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
                  </div>
                </div>
              </div>

              {activeFilterCount > 0 && (
                <button
                  onClick={clearFilters}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-red-500 hover:bg-red-50 border border-red-100 transition-all self-end"
                >
                  <X className="w-3.5 h-3.5" /> Clear
                </button>
              )}
            </div>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto relative" style={{ minHeight: 300 }}>
          {loading && (
            <div className="absolute inset-0 bg-white/70 backdrop-blur-[2px] z-10 flex items-center justify-center">
              <Loader2 className="w-7 h-7 text-indigo-500 animate-spin" />
            </div>
          )}

          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-100">
                {['Vehicle', 'Color', 'Mileage', 'Price', 'Status', 'Platforms', ''].map(h => (
                  <th key={h} className="px-5 py-3.5 text-[10px] font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginatedItems.map(item => {
                const isArchived = item.status === 'archived'
                return (
                  <tr
                    key={item.id}
                    onClick={() => router.push(`/dashboard/inventory/${item.id}`)}
                    className={cn(
                      'border-b border-slate-50 transition-colors cursor-pointer group',
                      isArchived ? 'opacity-50 hover:opacity-70' : 'hover:bg-indigo-50/30',
                    )}
                  >
                    {/* Vehicle */}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-10 bg-slate-100 rounded-xl overflow-hidden relative border border-slate-200 shrink-0">
                          {item.image_url ? (
                            <Image src={item.image_url} alt="" fill className="object-cover" unoptimized />
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <ImageIcon className="w-4 h-4 text-slate-300" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors truncate max-w-[160px]">
                            {item.year} {item.make} {item.model}
                          </p>
                          <p className="text-[10px] text-slate-400 font-medium truncate max-w-[160px]">
                            {item.trim || (item.vin ? `VIN: ${item.vin.substring(0, 8)}…` : 'No trim')}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Color */}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <div className={cn(
                          'w-3 h-3 rounded-full border border-slate-200 shrink-0',
                          item.exterior_color?.toLowerCase() === 'blue'   ? 'bg-blue-600'  :
                          item.exterior_color?.toLowerCase() === 'black'  ? 'bg-slate-900' :
                          item.exterior_color?.toLowerCase() === 'white'  ? 'bg-white'     :
                          item.exterior_color?.toLowerCase() === 'red'    ? 'bg-red-600'   :
                          item.exterior_color?.toLowerCase() === 'silver' ? 'bg-slate-300' :
                          item.exterior_color?.toLowerCase() === 'gray'   ? 'bg-slate-400' : 'bg-slate-200',
                        )} />
                        <span className="text-xs text-slate-600 font-medium truncate max-w-[80px]">
                          {item.exterior_color || '—'}
                        </span>
                      </div>
                    </td>

                    {/* Mileage */}
                    <td className="px-5 py-3.5 text-xs font-medium text-slate-600 whitespace-nowrap">
                      {item.mileage ? item.mileage.toLocaleString() + ' mi' : '—'}
                    </td>

                    {/* Price */}
                    <td className="px-5 py-3.5 text-sm font-bold text-slate-900 whitespace-nowrap">
                      {item.price ? `$${item.price.toLocaleString()}` : '—'}
                    </td>

                    {/* Status — inline editable, stops row click */}
                    <td className="px-5 py-3.5" onClick={e => e.stopPropagation()}>
                      <StatusCell
                        status={item.status || 'active'}
                        onSelect={s => handleStatusUpdate(item.id, s)}
                      />
                    </td>

                    {/* Platforms */}
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-1">
                        {[
                          { id: 'fb', l: 'F', bg: 'bg-blue-600'    },
                          { id: 'at', l: 'A', bg: 'bg-orange-500'  },
                          { id: 'cg', l: 'G', bg: 'bg-emerald-500' },
                        ].map(p => {
                          const on = item.syndicated_to?.includes(p.id)
                          return (
                            <div key={p.id} className={cn(
                              'w-5 h-5 rounded-md flex items-center justify-center text-[8px] font-black border',
                              on ? `${p.bg} text-white border-transparent` : 'bg-white border-slate-200 text-slate-300',
                            )}>
                              {p.l}
                            </div>
                          )
                        })}
                      </div>
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-3.5 text-right relative actions-dropdown" onClick={e => e.stopPropagation()}>
                      <button
                        onClick={() => setOpenDropdownId(openDropdownId === item.id ? null : item.id)}
                        className={cn(
                          'p-1.5 rounded-lg transition-all',
                          openDropdownId === item.id ? 'bg-indigo-50 text-indigo-600' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600',
                        )}
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {openDropdownId === item.id && (
                        <div className="absolute right-5 top-11 w-44 bg-white border border-slate-200 shadow-xl rounded-2xl py-1.5 z-20">
                          <button
                            onClick={() => { router.push(`/dashboard/inventory/${item.id}`); setOpenDropdownId(null) }}
                            className="w-full px-4 py-2 text-left text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-indigo-600 flex items-center gap-2 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" /> View Listing
                          </button>
                          <button
                            onClick={() => { router.push(`/dashboard/inventory/${item.id}/edit`); setOpenDropdownId(null) }}
                            className="w-full px-4 py-2 text-left text-xs font-bold text-slate-600 hover:bg-slate-50 hover:text-indigo-600 flex items-center gap-2 transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" /> Edit Listing
                          </button>
                          <div className="h-px bg-slate-100 my-1" />
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="w-full px-4 py-2 text-left text-xs font-bold text-red-500 hover:bg-red-50 flex items-center gap-2 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}

              {!loading && filteredItems.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center text-slate-400">
                    <Car className="w-10 h-10 mx-auto mb-3 opacity-25" />
                    <p className="font-semibold text-sm">No vehicles found</p>
                    {activeFilterCount > 0 && (
                      <button onClick={clearFilters} className="mt-2 text-xs text-indigo-500 font-bold hover:underline">
                        Clear filters
                      </button>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        {filteredItems.length > 0 && (
          <div className="px-5 py-3.5 border-t border-slate-100 flex items-center justify-between bg-slate-50/50">
            <p className="text-xs text-slate-500 font-medium">
              Showing{' '}
              <span className="font-bold text-slate-700">
                {Math.min((page - 1) * ITEMS_PER_PAGE + 1, filteredItems.length)}–{Math.min(page * ITEMS_PER_PAGE, filteredItems.length)}
              </span>{' '}
              of{' '}
              <span className="font-bold text-slate-700">{filteredItems.length}</span>{' '}
              vehicles
            </p>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(p => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                .reduce((acc: (number | '…')[], p, idx, arr) => {
                  if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push('…')
                  acc.push(p)
                  return acc
                }, [])
                .map((p, i) =>
                  p === '…' ? (
                    <span key={`dots-${i}`} className="px-1 text-slate-400 text-xs">…</span>
                  ) : (
                    <button
                      key={p}
                      onClick={() => setPage(p as number)}
                      className={cn(
                        'w-7 h-7 rounded-xl text-xs font-bold transition-all',
                        page === p ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100',
                      )}
                    >
                      {p}
                    </button>
                  ),
                )}

              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Quick-edit drawer (make/model/color only) */}
      <Drawer isOpen={isDrawerOpen} onClose={() => setIsDrawerOpen(false)} title="Quick Edit">
        <div className="space-y-5">
          {[
            { k: 'make',           label: 'Make',           ph: 'e.g. Toyota' },
            { k: 'model',          label: 'Model',          ph: 'e.g. Camry'  },
            { k: 'exterior_color', label: 'Exterior Color', ph: 'e.g. Black'  },
          ].map(f => (
            <div key={f.k} className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{f.label}</label>
              <input
                type="text"
                value={(formData as any)[f.k]}
                onChange={e => setFormData({ ...formData, [f.k]: e.target.value })}
                placeholder={f.ph}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all"
              />
            </div>
          ))}
          <p className="text-xs text-slate-400">
            For full edits,{' '}
            <button
              onClick={() => { setIsDrawerOpen(false); if (editingItem) router.push(`/dashboard/inventory/${editingItem.id}/edit`) }}
              className="text-indigo-600 font-bold hover:underline"
            >
              open the full edit page →
            </button>
          </p>
          <button
            onClick={handleSave}
            className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-indigo-700 transition-all shadow-md shadow-indigo-200 text-sm"
          >
            <Save className="w-4 h-4" /> Save Changes
          </button>
        </div>
      </Drawer>
    </div>
  )
}

export default function InventoryPage() {
  return (
    <Suspense fallback={
      <div className="p-8 flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    }>
      <InventoryContent />
    </Suspense>
  )
}
