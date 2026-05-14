'use client'

import React, { useEffect, useRef, useState } from 'react'
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { geoScatter, parseStateFromLocation } from '@/lib/geo'

interface Vehicle {
  id: string
  price: number
  make?: string
  model?: string
  year?: number
  mileage?: number
  vin?: string
  trim?: string
  image_url?: string
  condition?: string
  dealer_location?: string
  first_seen_at?: string
  [key: string]: any
}

interface MarketMapProps {
  vehicles: Vehicle[]
  marketAverage: number
  myVehicleIds?: Set<string>
  selectedId?: string
  onSelect?: (v: Vehicle) => void
  userCoords?: [number, number] | null
  radius?: string
}

type PinStatus = 'mine' | 'market'

type PinnedVehicle = Vehicle & {
  lat: number
  lng: number
  status: PinStatus
}

const STATUS_CONFIG: Record<PinStatus, { label: string; color: string; bg: string; glow: string; border: string }> = {
  mine:   { label: 'Your Inventory', color: '#6366f1', bg: '#6366f1', glow: 'rgba(99,102,241,0.30)',  border: 'rgba(165,167,255,0.35)' },
  market: { label: 'Market',         color: '#64748b', bg: '#475569', glow: 'rgba(100,116,139,0.20)', border: 'rgba(148,163,184,0.30)' },
}

function markerHtml(price: number, status: PinStatus, isSelected: boolean) {
  const c   = STATUS_CONFIG[status] ?? STATUS_CONFIG['market']
  const label   = price ? `$${(price / 1000).toFixed(0)}k` : '—'
  const size    = status === 'mine' ? '12px' : '11px'
  const weight  = status === 'mine' ? '900'  : '700'
  const scale   = status === 'mine' ? 'scale(1.15)' : 'scale(1)'
  const selRing = isSelected
    ? `box-shadow:0 0 0 3px white,0 0 0 5px ${c.bg},0 0 16px 4px ${c.glow},0 2px 6px rgba(0,0,0,.20);`
    : `box-shadow:0 0 0 2px ${c.border},0 0 10px 2px ${c.glow},0 2px 6px rgba(0,0,0,.18);`

  return `
    <div style="display:flex;flex-direction:column;align-items:center;transform:${scale};transform-origin:center bottom;">
      <div style="
        background:${c.bg};color:#fff;padding:3px 9px;border-radius:20px;
        font-size:${size};font-weight:${weight};font-family:system-ui,sans-serif;
        letter-spacing:.3px;white-space:nowrap;${selRing}
        border:1px solid rgba(255,255,255,.3);position:relative;z-index:1;
        ${isSelected ? 'animation:pinPulse 1.4s ease-in-out infinite;' : ''}
      ">${label}</div>
      <div style="
        width:6px;height:6px;background:${c.bg};border-radius:50%;
        margin-top:-3px;box-shadow:0 0 6px 2px ${c.glow};
      "></div>
    </div>
  `
}

function HoverCard({ vehicle, x, y, containerW }: {
  vehicle: PinnedVehicle
  x: number
  y: number
  containerW: number
}) {
  const cardW = 214
  const cardH = 240
  const cfg   = STATUS_CONFIG[vehicle.status] ?? STATUS_CONFIG['market']

  let left = x - cardW / 2
  let top  = y - cardH - 20
  left = Math.max(8, Math.min(left, containerW - cardW - 8))
  if (top < 8) top = y + 26

  return (
    <div style={{
      position: 'absolute', left, top, width: cardW, zIndex: 2000,
      background: '#fff', borderRadius: 14, border: '1px solid rgba(0,0,0,0.07)',
      boxShadow: '0 16px 48px rgba(0,0,0,0.14),0 2px 8px rgba(0,0,0,0.06)',
      overflow: 'hidden', pointerEvents: 'none',
      animation: 'hoverCardIn 0.14s cubic-bezier(.2,.8,.4,1) forwards',
      fontFamily: 'system-ui,sans-serif',
    }}>
      {vehicle.image_url ? (
        <img src={vehicle.image_url} alt="" style={{ width: '100%', height: 100, objectFit: 'cover', display: 'block', background: '#f1f5f9' }} />
      ) : (
        <div style={{ width: '100%', height: 100, background: 'linear-gradient(135deg,#f8fafc 0%,#e2e8f0 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none"><path d="M4 11L5.5 6.5H18.5L20 11M4 11V17H5.5M4 11H20M20 11V17H18.5M5.5 17V18.5M18.5 17V18.5M5.5 17H18.5M8 11L9 7M16 11L15 7" stroke="#cbd5e1" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/><circle cx="8" cy="15" r="1.2" fill="#cbd5e1"/><circle cx="16" cy="15" r="1.2" fill="#cbd5e1"/></svg>
        </div>
      )}
      <div style={{ padding: '10px 13px 13px' }}>
        <div style={{
          display: 'inline-flex', alignItems: 'center', gap: 4,
          background: cfg.color + '18', color: cfg.color, borderRadius: 20,
          padding: '2px 8px', fontSize: 9, fontWeight: 800, letterSpacing: '.7px',
          textTransform: 'uppercase', marginBottom: 7, border: `1px solid ${cfg.color}28`,
        }}>
          <span style={{ width: 5, height: 5, borderRadius: '50%', background: cfg.color, display: 'inline-block', flexShrink: 0 }} />
          {cfg.label}
        </div>
        <div style={{ fontWeight: 800, fontSize: 13, color: '#0f172a', lineHeight: 1.3, marginBottom: vehicle.trim ? 2 : 8 }}>
          {vehicle.year} {vehicle.make} {vehicle.model}
        </div>
        {vehicle.trim && (
          <div style={{ fontSize: 10, color: '#94a3b8', marginBottom: 8 }}>{vehicle.trim}</div>
        )}
        <div style={{ height: 1, background: '#f1f5f9', marginBottom: 8 }} />
        <div style={{ display: 'flex', gap: 16 }}>
          <div>
            <div style={{ fontSize: 9, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '.5px', marginBottom: 2 }}>Price</div>
            <div style={{ fontSize: 16, fontWeight: 900, color: cfg.color, letterSpacing: '-.3px' }}>
              {vehicle.price ? '$' + vehicle.price.toLocaleString() : '—'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 9, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '.5px', marginBottom: 2 }}>Mileage</div>
            <div style={{ fontSize: 16, fontWeight: 900, color: '#334155', letterSpacing: '-.3px' }}>
              {vehicle.mileage ? vehicle.mileage.toLocaleString() : '—'}
            </div>
          </div>
        </div>
        <p style={{ fontSize: 9, color: '#cbd5e1', marginTop: 6, letterSpacing: '.3px' }}>Click pin to compare</p>
      </div>
    </div>
  )
}

function radiusToZoom(radius?: string): number {
  switch (radius) {
    case '25 mi':  return 9
    case '50 mi':  return 8
    case '100 mi': return 7
    case '200 mi': return 6
    case '500 mi': return 5
    default:       return 4
  }
}

function MapUpdater({ count, userCoords, radius }: { count: number; userCoords?: [number, number] | null; radius?: string }) {
  const map = useMap()
  const didFit = useRef(false)
  useEffect(() => {
    if (userCoords) {
      map.setView(userCoords, radiusToZoom(radius))
    } else if (!didFit.current && count > 0) {
      map.setView([39.5, -98.35], 4)
      didFit.current = true
    }
  }, [userCoords, radius, count, map])
  return null
}

function MarkerLayer({ pinned, selectedId, onHover, onLeave, onSelect }: {
  pinned: PinnedVehicle[]
  selectedId?: string
  onHover: (v: PinnedVehicle, x: number, y: number) => void
  onLeave: () => void
  onSelect?: (v: PinnedVehicle) => void
}) {
  const map = useMap()
  return (
    <>
      {pinned.map(v => {
        const isSel = v.id === selectedId
        return (
          <Marker
            key={v.id}
            position={[v.lat, v.lng]}
            zIndexOffset={v.status === 'mine' ? 1000 : isSel ? 500 : 0}
            icon={L.divIcon({
              className:  '',
              html:       markerHtml(v.price, v.status, isSel),
              iconSize:   [64, 36],
              iconAnchor: [32, 36],
            })}
            eventHandlers={{
              mouseover: () => {
                const pt = map.latLngToContainerPoint([v.lat, v.lng])
                onHover(v, pt.x, pt.y)
              },
              mouseout:  () => onLeave(),
              click:     () => onSelect?.(v),
            }}
          />
        )
      })}
    </>
  )
}

export default function MarketMap({ vehicles, marketAverage, myVehicleIds, selectedId, onSelect, userCoords, radius }: MarketMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [hovered, setHovered] = useState<{ vehicle: PinnedVehicle; x: number; y: number } | null>(null)

  const pinned: PinnedVehicle[] = (() => {
    const stateCounters: Record<string, number> = {}
    return vehicles.slice(0, 300).map(v => {
      const loc = v.dealer_location
      const key = parseStateFromLocation(loc) ?? 'US'
      stateCounters[key] = (stateCounters[key] ?? 0) + 1
      const { lat, lng } = geoScatter(loc, stateCounters[key])

      const status: PinStatus = myVehicleIds?.has(v.id) ? 'mine' : 'market'

      return { ...v, lat, lng, status }
    })
  })()

  const myCount     = pinned.filter(p => p.status === 'mine').length
  const containerW  = containerRef.current?.offsetWidth ?? 800

  return (
    <>
      <style>{`
        @keyframes hoverCardIn {
          from { opacity:0; transform:translateY(8px) scale(0.96); }
          to   { opacity:1; transform:translateY(0)   scale(1);    }
        }
        @keyframes pinPulse {
          0%,100% { filter: brightness(1); }
          50%     { filter: brightness(1.2); }
        }
      `}</style>

      <div ref={containerRef} className="w-full h-full relative overflow-hidden">
        <MapContainer
          center={[39.5, -98.35]}
          zoom={4}
          scrollWheelZoom
          zoomControl={false}
          className="w-full h-full"
          style={{ background: '#e8edf2' }}
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
            subdomains="abcd"
            maxZoom={19}
          />
          <MapUpdater count={vehicles.length} userCoords={userCoords} radius={radius} />
          <MarkerLayer
            pinned={pinned}
            selectedId={selectedId}
            onHover={(v, x, y) => setHovered({ vehicle: v, x, y })}
            onLeave={() => setHovered(null)}
            onSelect={onSelect}
          />
        </MapContainer>

        {/* Legend */}
        <div style={{
          position: 'absolute', bottom: 20, left: 16, zIndex: 1000,
          background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(14px)',
          border: '1px solid rgba(0,0,0,0.07)', borderRadius: 14,
          padding: '10px 14px', boxShadow: '0 4px 24px rgba(0,0,0,0.09)',
        }}>
          <div style={{ color: '#94a3b8', fontSize: 9, fontWeight: 700, letterSpacing: '.8px', textTransform: 'uppercase', marginBottom: 8, fontFamily: 'system-ui,sans-serif' }}>
            Price vs Market
          </div>
          {([
            { status: 'mine'   as PinStatus, extra: `${myCount} cars`                       },
            { status: 'market' as PinStatus, extra: `${pinned.length - myCount} listings`   },
          ] as const).map(({ status, extra }) => {
            const cfg = STATUS_CONFIG[status]
            return (
              <div key={status} style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 5, fontFamily: 'system-ui,sans-serif' }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: cfg.color, boxShadow: `0 0 5px ${cfg.color}70`, flexShrink: 0 }} />
                <span style={{ color: '#374151', fontSize: 10, fontWeight: 600 }}>
                  {cfg.label} <span style={{ color: '#94a3b8' }}>({extra})</span>
                </span>
              </div>
            )
          })}
          <div style={{ color: '#94a3b8', fontSize: 9, marginTop: 6, fontFamily: 'system-ui,sans-serif' }}>
            Showing {pinned.length} of {vehicles.length} listings
          </div>
        </div>

        {/* Active badge */}
        <div style={{
          position: 'absolute', top: 16, left: 16, zIndex: 1000,
          background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(14px)',
          border: '1px solid rgba(0,0,0,0.07)', borderRadius: 10,
          padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 6,
          boxShadow: '0 4px 16px rgba(0,0,0,0.08)', fontFamily: 'system-ui,sans-serif',
        }}>
          <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#6366f1', boxShadow: '0 0 7px #6366f180', flexShrink: 0 }} />
          <span style={{ color: '#1e293b', fontSize: 11, fontWeight: 700 }}>
            {vehicles.length.toLocaleString()} Listings
            {myCount > 0 && (
              <span style={{ color: '#6366f1' }}> · {myCount} Yours</span>
            )}
          </span>
        </div>

        {/* Hover card */}
        {hovered && (
          <HoverCard
            vehicle={hovered.vehicle}
            x={hovered.x}
            y={hovered.y}
            containerW={containerW}
          />
        )}
      </div>
    </>
  )
}
