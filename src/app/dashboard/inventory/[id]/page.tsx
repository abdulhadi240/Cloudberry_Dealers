'use client'

import React, { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import Image from 'next/image'
import {
  ArrowLeft, Edit2, ExternalLink, ChevronLeft, ChevronRight,
  Gauge, Fuel, Settings, Navigation, Palette, Calendar,
  FileText, TrendingUp, Car, Share2, Loader2, CheckCircle2,
  Hash, Zap, Star, Phone, MapPin, Building2,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase'

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&q=80&w=1200'

function conditionMeta(condition: string | null) {
  switch (condition) {
    case 'new':  return { label: 'New',               cls: 'bg-emerald-100 text-emerald-700 border-emerald-200' }
    case 'cpo':  return { label: 'Certified Pre-Owned', cls: 'bg-blue-100 text-blue-700 border-blue-200' }
    default:     return { label: 'Used',              cls: 'bg-slate-100 text-slate-600 border-slate-200' }
  }
}

export default function VehicleDetailPage() {
  const router   = useRouter()
  const params   = useParams()
  const id       = params.id as string
  const supabase = createClient()

  const [vehicle,     setVehicle]     = useState<any>(null)
  const [loading,     setLoading]     = useState(true)
  const [activeIdx,   setActiveIdx]   = useState(0)
  const [imgError,    setImgError]    = useState<Record<number, boolean>>({})
  const [copied,      setCopied]      = useState(false)

  const handleShare = async () => {
    const url   = window.location.href
    const title = vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : 'Vehicle Listing'
    if (typeof navigator !== 'undefined' && navigator.share) {
      try { await navigator.share({ title, url }) } catch { /* cancelled */ }
    } else {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  useEffect(() => {
    if (!id) return
    ;(async () => {
      const { data } = await supabase
        .from('vehicles')
        .select('*, vehicle_listings(*), vehicle_images(*), vehicle_features(feature, feature_category)')
        .eq('id', id)
        .single()
      if (data) {
        const tableFeatures = (data.vehicle_features ?? []).map((f: any) => f.feature).filter(Boolean)
        const listing       = data.vehicle_listings?.[0]
        const rawFeatures   = listing?.raw_data?.features ?? []
        const rawDealer     = listing?.raw_data?.dealer ?? {}
        setVehicle({
          ...data,
          price:        listing?.price      || 0,
          mileage:      listing?.mileage    || 0,
          detail_url:   listing?.detail_url || null,
          images:       (data.vehicle_images ?? []).map((i: any) => i.url).filter(Boolean),
          features:     tableFeatures.length ? tableFeatures : rawFeatures,
          dealer_name:  rawDealer.name     || null,
          dealer_phone: rawDealer.phone    || null,
          dealer_city:  rawDealer.city     || rawDealer.location || null,
        })
      }
      setLoading(false)
    })()
  }, [id]) // eslint-disable-line

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    )
  }

  if (!vehicle) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4">
        <Car className="w-12 h-12 text-slate-300" />
        <p className="text-slate-500 font-semibold">Vehicle not found</p>
        <button onClick={() => router.back()} className="text-sm font-bold text-indigo-600 hover:underline">
          ← Back to Inventory
        </button>
      </div>
    )
  }

  const images  = vehicle.images.length ? vehicle.images : [FALLBACK_IMG]
  const cond    = conditionMeta(vehicle.condition)
  const curImg  = imgError[activeIdx] ? FALLBACK_IMG : images[activeIdx]

  const specRows = [
    { label: 'Year',           value: vehicle.year                                       },
    { label: 'Make',           value: vehicle.make                                       },
    { label: 'Model',          value: vehicle.model                                      },
    { label: 'Trim',           value: vehicle.trim                                       },
    { label: 'Condition',      value: cond.label                                         },
    { label: 'Mileage',        value: vehicle.mileage ? `${vehicle.mileage.toLocaleString()} mi` : null },
    { label: 'Engine',         value: vehicle.engine                                     },
    { label: 'Fuel Type',      value: vehicle.fuel_type                                  },
    { label: 'Transmission',   value: vehicle.transmission                               },
    { label: 'Drivetrain',     value: vehicle.drivetrain                                 },
    { label: 'Exterior Color', value: vehicle.exterior_color                             },
    { label: 'City MPG',       value: vehicle.city_mpg    ? `${vehicle.city_mpg} mpg`    : null },
    { label: 'Highway MPG',    value: vehicle.highway_mpg ? `${vehicle.highway_mpg} mpg` : null },
    { label: 'VIN',            value: vehicle.vin,   mono: true                          },
    { label: 'Stock #',        value: vehicle.stock_number                               },
  ].filter(r => r.value)

  const defaultDesc = [
    `${vehicle.year} ${vehicle.make} ${vehicle.model}${vehicle.trim ? ' ' + vehicle.trim : ''}.`,
    vehicle.mileage  ? `${vehicle.mileage.toLocaleString()} miles.`          : '',
    vehicle.fuel_type   ? `${vehicle.fuel_type} powered.`                   : '',
    vehicle.transmission ? `${vehicle.transmission} transmission.`          : '',
    vehicle.drivetrain  ? `${vehicle.drivetrain}.`                          : '',
    'Contact us today for more information or to schedule a test drive.',
  ].filter(Boolean).join(' ')

  return (
    <div className="min-h-screen bg-slate-50 overflow-x-hidden cb-slide-up">

      {/* ── Sticky nav bar ─────────────────────────────────────────────────── */}
      <div className="sticky top-16 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-indigo-600 transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden xs:inline">Back</span>
          </button>

          <p className="text-sm font-bold text-slate-700 hidden sm:block truncate">
            {vehicle.year} {vehicle.make} {vehicle.model}
          </p>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleShare}
              className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-all text-sm font-bold"
            >
              {copied ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span className="text-emerald-600 text-xs">Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-4 h-4" />
                  <span className="hidden sm:inline text-xs">Share</span>
                </>
              )}
            </button>
            <button
              onClick={() => router.push(`/dashboard/inventory/${id}/edit`)}
              className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 bg-indigo-600 text-white text-sm font-bold rounded-xl hover:bg-indigo-700 transition-all shadow-sm"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Edit Listing</span>
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 sm:py-6">

        {/* ── Title bar (mobile) ──────────────────────────────────────────── */}
        <div className="mb-5">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className={cn('px-2.5 py-0.5 rounded-lg text-[11px] font-bold border', cond.cls)}>
              {cond.label}
            </span>
            {vehicle.stock_number && (
              <span className="px-2.5 py-0.5 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-500 border border-slate-200">
                STK# {vehicle.stock_number}
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-slate-900 leading-tight pt-2.5">
            {vehicle.year} {vehicle.make} {vehicle.model}
            {vehicle.trim && <span className="text-slate-400 font-semibold ml-2 text-base sm:text-xl">{vehicle.trim}</span>}
          </h1>
        </div>

        {/* ── Main grid: gallery + sidebar ────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,540px)_320px] gap-6 mb-6">

          {/* Gallery */}
          <div className="space-y-3 min-w-0">
            {/* Main photo — 16:9 aspect ratio, max 320px tall */}
            <div className="relative w-full bg-slate-200 rounded-2xl overflow-hidden group" style={{ aspectRatio: '16/9', maxHeight: '320px' }}>
              <Image
                src={curImg}
                alt={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
                fill
                sizes="(max-width: 1024px) 100vw, calc(100vw - 640px)"
                className="object-cover transition-opacity duration-300"
                unoptimized
                onError={() => setImgError(e => ({ ...e, [activeIdx]: true }))}
              />

              {images.length > 1 && (
                <>
                  <button
                    onClick={() => setActiveIdx(i => Math.max(0, i - 1))}
                    disabled={activeIdx === 0}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm shadow-md flex items-center justify-center disabled:opacity-30 hover:bg-white transition-all sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <ChevronLeft className="w-5 h-5 text-slate-700" />
                  </button>
                  <button
                    onClick={() => setActiveIdx(i => Math.min(images.length - 1, i + 1))}
                    disabled={activeIdx === images.length - 1}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm shadow-md flex items-center justify-center disabled:opacity-30 hover:bg-white transition-all sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <ChevronRight className="w-5 h-5 text-slate-700" />
                  </button>
                  <div className="absolute bottom-3 right-3 bg-black/50 text-white text-xs font-bold px-2.5 py-1 rounded-full backdrop-blur-sm">
                    {activeIdx + 1} / {images.length}
                  </div>
                </>
              )}
            </div>

            {/* Thumbnails */}
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {images.map((img: string, i: number) => (
                  <button
                    key={i}
                    onClick={() => setActiveIdx(i)}
                    className={cn(
                      'relative w-20 h-14 rounded-xl overflow-hidden shrink-0 border-2 transition-all flex-none',
                      activeIdx === i
                        ? 'border-indigo-500 shadow-md shadow-indigo-100'
                        : 'border-slate-200 opacity-60 hover:opacity-100',
                    )}
                  >
                    <Image src={imgError[i] ? FALLBACK_IMG : img} alt="" fill sizes="80px" className="object-cover" unoptimized />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Pricing + quick-info card */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 flex flex-col gap-4 sm:gap-5 h-fit">

            {/* Price */}
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Asking Price</p>
              <p className="text-3xl sm:text-4xl font-black text-indigo-600 leading-none">
                {vehicle.price ? `$${vehicle.price.toLocaleString()}` : '—'}
              </p>
            </div>

            <div className="h-px bg-slate-100" />

            {/* Quick specs grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2 sm:gap-2.5">
              {[
                { icon: Gauge,      label: 'Mileage',      value: vehicle.mileage ? `${vehicle.mileage.toLocaleString()} mi` : '—' },
                { icon: Fuel,       label: 'Fuel',          value: vehicle.fuel_type    || '—' },
                { icon: Settings,   label: 'Transmission',  value: vehicle.transmission || '—' },
                { icon: Navigation, label: 'Drivetrain',    value: vehicle.drivetrain   || '—' },
                { icon: Palette,    label: 'Ext. Color',    value: vehicle.exterior_color || '—' },
                { icon: Calendar,   label: 'Year',          value: vehicle.year?.toString() || '—' },
              ].map(({ icon: Icon, label, value }) => (
                <div key={label} className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                    <Icon className="w-3 h-3 shrink-0" />
                    <span className="text-[9px] font-bold uppercase tracking-wider">{label}</span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 truncate">{value}</p>
                </div>
              ))}
            </div>

            {/* Syndication status */}
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">Published To</p>
              <div className="space-y-2">
                {[
                  { id: 'fb', label: 'Facebook Marketplace', dot: 'bg-blue-500' },
                ].map(p => {
                  const live = vehicle.syndicated_to?.includes(p.id)
                  return (
                    <div key={p.id} className={cn(
                      'flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs',
                      live ? 'bg-slate-50' : 'opacity-35',
                    )}>
                      <div className={cn('w-2 h-2 rounded-full shrink-0', live ? p.dot : 'bg-slate-300')} />
                      <span className="font-semibold text-slate-600 flex-1">{p.label}</span>
                      {live && (
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                          Live
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* External listing link */}
            {vehicle.detail_url && (
              <a
                href={vehicle.detail_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 py-2.5 border border-slate-200 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 hover:border-slate-300 transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5" /> View Original Listing
              </a>
            )}

            {/* Dealer contact */}
            {(vehicle.dealer_name || vehicle.dealer_phone || vehicle.dealer_city) && (
              <div className="pt-1">
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">Dealer Contact</p>
                <div className="space-y-1.5">
                  {vehicle.dealer_name && (
                    <div className="flex items-center gap-2 text-xs text-slate-700">
                      <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-semibold truncate">{vehicle.dealer_name}</span>
                    </div>
                  )}
                  {vehicle.dealer_phone && (
                    <a href={`tel:${vehicle.dealer_phone}`} className="flex items-center gap-2 text-xs text-indigo-600 hover:text-indigo-800 transition-colors">
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-semibold">{vehicle.dealer_phone}</span>
                    </a>
                  )}
                  {vehicle.dealer_city && (
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{vehicle.dealer_city}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ── Features & Options ──────────────────────────────────────────── */}
        {vehicle.features?.length > 0 && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6 mb-6">
            <h2 className="font-bold text-slate-900 text-sm mb-4 flex items-center gap-2">
              <Star className="w-4 h-4 text-indigo-400" /> Features &amp; Options
              <span className="ml-auto text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                {vehicle.features.length}
              </span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {vehicle.features.map((feat: string, i: number) => (
                <span
                  key={i}
                  className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-600"
                >
                  {feat}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* ── Bottom: full specs + description ────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">

          {/* Full spec table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
            <h2 className="font-bold text-slate-900 text-sm mb-4 sm:mb-5 flex items-center gap-2">
              <Car className="w-4 h-4 text-indigo-400" /> Vehicle Specifications
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
              {specRows.map(({ label, value, mono }: any) => (
                <div key={label} className="flex items-center justify-between py-3 border-b border-slate-50 last:border-0 gap-4">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide shrink-0">{label}</span>
                  <span className={cn(
                    'text-xs font-bold text-slate-800 text-right truncate max-w-[200px]',
                    mono && 'font-mono text-[10px] text-slate-500',
                  )}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Description + market badge */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
              <h2 className="font-bold text-slate-900 text-sm mb-3 flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-400" /> Description
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {(vehicle.description || defaultDesc)
                  .replace(/\s*read\s*(more|less)\s*/gi, ' ')
                  .trim()}
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-6">
              <h2 className="font-bold text-slate-900 text-sm mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-indigo-400" /> Listing Performance
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Days Listed', value: '—',  icon: Calendar     },
                  { label: 'Page Views',  value: '—',  icon: Zap          },
                  { label: 'Inquiries',   value: '—',  icon: Hash         },
                  { label: 'Test Drives', value: '—',  icon: CheckCircle2 },
                ].map(({ label, value, icon: Icon }) => (
                  <div key={label} className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                    <div className="flex items-center gap-1.5 text-slate-400 mb-1">
                      <Icon className="w-3 h-3" />
                      <span className="text-[9px] font-bold uppercase tracking-wider">{label}</span>
                    </div>
                    <p className="text-lg font-black text-slate-800">{value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
