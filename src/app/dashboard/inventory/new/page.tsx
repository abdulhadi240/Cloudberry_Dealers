'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  ArrowLeft, Save, Plus, X, ChevronDown, Loader2,
  Car, Tag, Gauge, Fuel, Settings, Palette, FileText, Globe, Camera,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase'

// ── Constants ───────────────────────────────────────────────────────────────
const CONDITIONS    = ['Used', 'New', 'Certified Pre-Owned']
const FUEL_TYPES    = ['Gasoline', 'Diesel', 'Hybrid', 'Electric', 'Plug-in Hybrid']
const TRANSMISSIONS = ['Automatic', 'Manual', 'CVT', 'Dual-Clutch']
const DRIVETRAINS   = ['FWD', 'RWD', 'AWD', '4WD', '4x4']
const YEARS         = Array.from({ length: 30 }, (_, i) => (new Date().getFullYear() + 1 - i).toString())

const PLATFORMS = [
  { id: 'fb',  label: 'Facebook',   dot: 'bg-blue-500'    },
  { id: 'at',  label: 'AutoTrader', dot: 'bg-orange-500'  },
  { id: 'cg',  label: 'CarGurus',   dot: 'bg-emerald-500' },
  { id: 'cdc', label: 'Cars.com',   dot: 'bg-red-500'     },
]

interface FormState {
  year: string; make: string; model: string; trim: string; condition: string
  vin: string; stock_number: string
  price: string; msrp: string
  mileage: string; fuel_type: string; transmission: string
  drivetrain: string; engine: string; city_mpg: string; highway_mpg: string
  exterior_color: string; interior_color: string
  description: string
}

// ── Sub-components ───────────────────────────────────────────────────────────
function Section({
  num, icon: Icon, title, children,
}: { num: string; icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
        <span className="w-6 h-6 rounded-full bg-indigo-600 text-white text-[11px] font-black flex items-center justify-center shrink-0">
          {num}
        </span>
        <Icon className="w-4 h-4 text-indigo-400 shrink-0" />
        <h3 className="font-bold text-slate-800 text-sm">{title}</h3>
      </div>
      <div className="p-6">{children}</div>
    </div>
  )
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{label}</label>
      {children}
    </div>
  )
}

// ── Page ────────────────────────────────────────────────────────────────────
export default function AddVehiclePage() {
  const router   = useRouter()
  const supabase = createClient()
  const [saving,    setSaving]    = useState(false)
  const [imageUrls, setImageUrls] = useState<string[]>([''])
  const [platforms, setPlatforms] = useState<string[]>([])

  const [form, setForm] = useState<FormState>({
    year:           new Date().getFullYear().toString(),
    make:           '',
    model:          '',
    trim:           '',
    condition:      'Used',
    vin:            '',
    stock_number:   '',
    price:          '',
    msrp:           '',
    mileage:        '',
    fuel_type:      'Gasoline',
    transmission:   'Automatic',
    drivetrain:     'FWD',
    engine:         '',
    city_mpg:       '',
    highway_mpg:    '',
    exterior_color: '',
    interior_color: '',
    description:    '',
  })

  const set = (k: keyof FormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm(f => ({ ...f, [k]: e.target.value }))

  const handleSave = async () => {
    if (!form.make || !form.model) return
    setSaving(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const conditionVal =
        form.condition === 'Certified Pre-Owned' ? 'cpo' : form.condition.toLowerCase()

      const { data: vehicle, error: vErr } = await supabase
        .from('vehicles')
        .insert([{
          year:           parseInt(form.year)        || null,
          make:           form.make,
          model:          form.model,
          trim:           form.trim                  || null,
          condition:      conditionVal,
          vin:            form.vin                   || null,
          stock_number:   form.stock_number          || null,
          drivetrain:     form.drivetrain            || null,
          fuel_type:      form.fuel_type             || null,
          transmission:   form.transmission          || null,
          engine:         form.engine                || null,
          exterior_color: form.exterior_color        || null,
          city_mpg:       parseInt(form.city_mpg)    || null,
          highway_mpg:    parseInt(form.highway_mpg) || null,
          status:         'active',
        }])
        .select()
        .single()

      if (vErr || !vehicle) throw vErr

      // Insert listing row (price + mileage) — get ID back to link user
      const { data: listing, error: lErr } = await supabase
        .from('vehicle_listings')
        .insert([{
          vehicle_id: vehicle.id,
          price:   parseFloat(form.price.replace(/[$,]/g, ''))  || 0,
          mileage: parseInt(form.mileage.replace(/[, ]/g, ''))  || 0,
        }])
        .select('id')
        .single()

      if (!lErr && listing && user) {
        // Associate this listing with the current user
        await supabase.from('user_vehicle_imports').insert([{
          user_id:    user.id,
          listing_id: listing.id,
          status:     'imported',
        }])
      }

      // Insert images
      const validUrls = imageUrls.filter(u => u.trim())
      if (validUrls.length) {
        await supabase.from('vehicle_images').insert(
          validUrls.map((url, idx) => ({ vehicle_id: vehicle.id, url, sort_order: idx }))
        )
      }

      router.push('/dashboard/inventory')
    } catch (err) {
      console.error('Save error:', err)
    } finally {
      setSaving(false)
    }
  }

  const inputCls  = 'w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition-all placeholder:text-slate-300'
  const selectCls = cn(inputCls, 'appearance-none')

  return (
    <div className="min-h-screen bg-slate-50">

      {/* ── Sticky header ──────────────────────────────────────────────────── */}
      <div className="sticky top-16 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/dashboard/inventory')}
              className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 hover:text-slate-700 transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-black text-slate-900 text-sm leading-none">Add New Vehicle</h1>
              <p className="text-[11px] text-slate-400 mt-0.5">Fill in the details below then save</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => router.push('/dashboard/inventory')}
              className="px-4 py-2 text-sm font-bold text-slate-500 hover:bg-slate-100 rounded-xl transition-all"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !form.make || !form.model}
              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white text-sm font-bold rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-indigo-200"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {saving ? 'Saving…' : 'Save Vehicle'}
            </button>
          </div>
        </div>
      </div>

      {/* ── Form body ──────────────────────────────────────────────────────── */}
      <div className="max-w-4xl mx-auto px-6 py-8 space-y-4">

        {/* 1 · Overview */}
        <Section num="1" icon={Car} title="Vehicle Overview">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Field label="Year">
              <div className="relative">
                <select value={form.year} onChange={set('year')} className={selectCls}>
                  {YEARS.map(y => <option key={y}>{y}</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
              </div>
            </Field>
            <Field label="Make *">
              <input type="text" value={form.make} onChange={set('make')} placeholder="e.g. Toyota" className={inputCls} />
            </Field>
            <Field label="Model *">
              <input type="text" value={form.model} onChange={set('model')} placeholder="e.g. Camry" className={inputCls} />
            </Field>
            <Field label="Trim">
              <input type="text" value={form.trim} onChange={set('trim')} placeholder="e.g. XSE V6" className={inputCls} />
            </Field>
            <Field label="Condition">
              <div className="relative">
                <select value={form.condition} onChange={set('condition')} className={selectCls}>
                  {CONDITIONS.map(c => <option key={c}>{c}</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
              </div>
            </Field>
          </div>
        </Section>

        {/* 2 · Identification */}
        <Section num="2" icon={Tag} title="Identification">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="VIN">
              <input
                type="text"
                value={form.vin}
                onChange={set('vin')}
                placeholder="17-digit VIN number"
                maxLength={17}
                className={cn(inputCls, 'font-mono tracking-widest uppercase')}
              />
            </Field>
            <Field label="Stock #">
              <input type="text" value={form.stock_number} onChange={set('stock_number')} placeholder="e.g. STK-00123" className={inputCls} />
            </Field>
          </div>
        </Section>

        {/* 3 · Pricing */}
        <Section num="3" icon={Tag} title="Pricing">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Asking Price">
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm pointer-events-none">$</span>
                <input type="text" value={form.price} onChange={set('price')} placeholder="0" className={cn(inputCls, 'pl-7')} />
              </div>
            </Field>
            <Field label="MSRP (optional)">
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-sm pointer-events-none">$</span>
                <input type="text" value={form.msrp} onChange={set('msrp')} placeholder="0" className={cn(inputCls, 'pl-7')} />
              </div>
            </Field>
          </div>
        </Section>

        {/* 4 · Specifications */}
        <Section num="4" icon={Gauge} title="Specifications">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <Field label="Mileage">
              <div className="relative">
                <input type="text" value={form.mileage} onChange={set('mileage')} placeholder="0" className={cn(inputCls, 'pr-8')} />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none">mi</span>
              </div>
            </Field>

            <Field label="Fuel Type">
              <div className="relative">
                <select value={form.fuel_type} onChange={set('fuel_type')} className={selectCls}>
                  {FUEL_TYPES.map(f => <option key={f}>{f}</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
              </div>
            </Field>

            <Field label="Transmission">
              <div className="relative">
                <select value={form.transmission} onChange={set('transmission')} className={selectCls}>
                  {TRANSMISSIONS.map(t => <option key={t}>{t}</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
              </div>
            </Field>

            <Field label="Drivetrain">
              <div className="relative">
                <select value={form.drivetrain} onChange={set('drivetrain')} className={selectCls}>
                  {DRIVETRAINS.map(d => <option key={d}>{d}</option>)}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
              </div>
            </Field>

            <Field label="Engine">
              <input type="text" value={form.engine} onChange={set('engine')} placeholder="e.g. 2.5L 4-Cyl" className={inputCls} />
            </Field>

            <div className="grid grid-cols-2 gap-2">
              <Field label="City MPG">
                <input type="number" value={form.city_mpg} onChange={set('city_mpg')} placeholder="—" className={inputCls} />
              </Field>
              <Field label="Hwy MPG">
                <input type="number" value={form.highway_mpg} onChange={set('highway_mpg')} placeholder="—" className={inputCls} />
              </Field>
            </div>
          </div>
        </Section>

        {/* 5 · Appearance */}
        <Section num="5" icon={Palette} title="Appearance">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Exterior Color">
              <input type="text" value={form.exterior_color} onChange={set('exterior_color')} placeholder="e.g. Midnight Black" className={inputCls} />
            </Field>
            <Field label="Interior Color">
              <input type="text" value={form.interior_color} onChange={set('interior_color')} placeholder="e.g. Black Leather" className={inputCls} />
            </Field>
          </div>
        </Section>

        {/* 6 · Description */}
        <Section num="6" icon={FileText} title="Description">
          <Field label="Vehicle Description">
            <textarea
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Describe the vehicle's condition, notable features, service history, and any highlights…"
              rows={5}
              className={cn(inputCls, 'resize-none leading-relaxed')}
            />
          </Field>
        </Section>

        {/* 7 · Photos */}
        <Section num="7" icon={Camera} title="Photos">
          <div className="space-y-3">
            {imageUrls.map((url, i) => (
              <div key={i} className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="url"
                    value={url}
                    onChange={e => {
                      const next = [...imageUrls]
                      next[i] = e.target.value
                      setImageUrls(next)
                    }}
                    placeholder="https://… paste image URL"
                    className={inputCls}
                  />
                  {imageUrls.length > 1 && (
                    <button
                      onClick={() => setImageUrls(imageUrls.filter((_, j) => j !== i))}
                      className="p-2.5 rounded-xl border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-200 transition-all shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {url.trim() && (
                  <img
                    src={url}
                    alt=""
                    className="w-24 h-16 object-cover rounded-xl border border-slate-200 bg-slate-100"
                    onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
                  />
                )}
              </div>
            ))}

            <button
              onClick={() => setImageUrls([...imageUrls, ''])}
              className="flex items-center gap-2 text-sm font-bold text-indigo-600 hover:text-indigo-700 px-3 py-2 rounded-xl hover:bg-indigo-50 transition-all"
            >
              <Plus className="w-4 h-4" /> Add Another Photo URL
            </button>
          </div>
        </Section>

        {/* 8 · Publish */}
        <Section num="8" icon={Globe} title="Publish To Marketplaces">
          <div className="flex flex-wrap gap-3">
            {PLATFORMS.map(p => {
              const active = platforms.includes(p.id)
              return (
                <button
                  key={p.id}
                  onClick={() => setPlatforms(prev => active ? prev.filter(x => x !== p.id) : [...prev, p.id])}
                  className={cn(
                    'flex items-center gap-2.5 px-4 py-2.5 rounded-xl border-2 text-sm font-bold transition-all',
                    active
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300',
                  )}
                >
                  <div className={cn('w-2 h-2 rounded-full', active ? p.dot : 'bg-slate-300')} />
                  {p.label}
                </button>
              )
            })}
          </div>
          {platforms.length > 0 && (
            <p className="mt-4 text-xs font-semibold text-emerald-600 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse inline-block" />
              Will publish to {platforms.length} platform{platforms.length > 1 ? 's' : ''} on save
            </p>
          )}
        </Section>

        {/* Bottom save bar */}
        <div className="flex justify-end gap-3 pt-2 pb-8">
          <button
            onClick={() => router.push('/dashboard/inventory')}
            className="px-5 py-2.5 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !form.make || !form.model}
            className="flex items-center gap-2 px-6 py-2.5 bg-indigo-600 text-white text-sm font-bold rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md shadow-indigo-200"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? 'Saving…' : 'Save Vehicle'}
          </button>
        </div>
      </div>
    </div>
  )
}
