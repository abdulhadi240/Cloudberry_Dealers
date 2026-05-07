'use client'

import React, { useEffect, useRef } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

interface Vehicle {
  id: string
  price: number
  make?: string
  model?: string
  year?: number
  mileage?: number
  vin?: string
  trim?: string
  [key: string]: any
}

interface MarketMapProps {
  vehicles: Vehicle[]
  marketAverage: number
  selectedVin?: string
}

// Deterministic scatter — golden-angle spiral so pins don't stack
function scatter(lat: number, lng: number, i: number) {
  const angle = i * 137.508 * (Math.PI / 180)
  const r = 0.6 * Math.sqrt((i + 1) / 8)
  return { lat: lat + r * Math.cos(angle), lng: lng + r * Math.sin(angle) }
}

function markerHtml(price: number, status: 'mine' | 'under' | 'over' | 'within') {
  const colors: Record<string, { bg: string; glow: string; border: string }> = {
    mine:   { bg: '#6366f1', glow: 'rgba(99,102,241,0.55)', border: 'rgba(165,167,255,0.4)' },
    under:  { bg: '#10b981', glow: 'rgba(16,185,129,0.5)',  border: 'rgba(52,211,153,0.4)' },
    within: { bg: '#f59e0b', glow: 'rgba(245,158,11,0.5)',  border: 'rgba(251,191,36,0.4)' },
    over:   { bg: '#ef4444', glow: 'rgba(239,68,68,0.5)',   border: 'rgba(252,165,165,0.4)' },
  }
  const c = colors[status]
  const label = price ? `$${(price / 1000).toFixed(0)}k` : '—'
  const size  = status === 'mine' ? '13px' : '11px'
  const weight = status === 'mine' ? '900' : '700'
  const scale = status === 'mine' ? 'scale(1.15)' : 'scale(1)'

  return `
    <div style="
      display:flex; flex-direction:column; align-items:center;
      transform:${scale}; transform-origin:center bottom;
    ">
      <div style="
        background:${c.bg};
        color:#fff;
        padding:3px 9px;
        border-radius:20px;
        font-size:${size};
        font-weight:${weight};
        font-family:system-ui,sans-serif;
        letter-spacing:.3px;
        white-space:nowrap;
        box-shadow:0 0 0 2px ${c.border}, 0 0 14px 2px ${c.glow}, 0 2px 8px rgba(0,0,0,.45);
        border:1px solid rgba(255,255,255,.18);
        backdrop-filter:blur(4px);
        position:relative;
        z-index:1;
      ">${label}</div>
      <div style="
        width:6px; height:6px;
        background:${c.bg};
        border-radius:50%;
        margin-top:-3px;
        box-shadow:0 0 10px 3px ${c.glow};
      "></div>
    </div>
  `
}

function popupHtml(v: Vehicle, status: 'mine' | 'under' | 'over' | 'within') {
  const badge = status === 'mine' ? 'My Vehicle' : status === 'under' ? 'Under Market' : status === 'over' ? 'Over Market' : 'At Market'
  const badgeColor = status === 'mine' ? '#6366f1' : status === 'under' ? '#10b981' : status === 'over' ? '#ef4444' : '#f59e0b'

  return `
    <div style="
      font-family:system-ui,sans-serif;
      min-width:180px;
      background:#1e1e2e;
      border-radius:12px;
      overflow:hidden;
      border:1px solid rgba(255,255,255,.08);
    ">
      <div style="padding:12px 14px 10px;">
        <div style="
          display:inline-block;
          background:${badgeColor}22;
          color:${badgeColor};
          font-size:9px;
          font-weight:800;
          letter-spacing:.8px;
          text-transform:uppercase;
          padding:2px 8px;
          border-radius:20px;
          margin-bottom:6px;
          border:1px solid ${badgeColor}44;
        ">${badge}</div>
        <div style="color:#e2e8f0;font-weight:800;font-size:13px;line-height:1.3;margin-bottom:2px;">
          ${v.year || ''} ${v.make || ''} ${v.model || ''}
        </div>
        ${v.trim ? `<div style="color:#64748b;font-size:10px;margin-bottom:8px;">${v.trim}</div>` : '<div style="margin-bottom:8px;"></div>'}
        <div style="display:flex;gap:16px;">
          <div>
            <div style="color:#475569;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;">Price</div>
            <div style="color:#e2e8f0;font-size:15px;font-weight:900;">
              ${v.price ? '$' + v.price.toLocaleString() : '—'}
            </div>
          </div>
          <div>
            <div style="color:#475569;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;">Mileage</div>
            <div style="color:#e2e8f0;font-size:15px;font-weight:900;">
              ${v.mileage ? v.mileage.toLocaleString() : '—'}
            </div>
          </div>
        </div>
      </div>
      ${v.vin ? `
        <div style="
          padding:6px 14px;
          background:rgba(255,255,255,.04);
          border-top:1px solid rgba(255,255,255,.06);
          color:#475569;
          font-size:9px;
          font-weight:600;
          letter-spacing:.3px;
        ">VIN: ${v.vin}</div>
      ` : ''}
    </div>
  `
}

function MapUpdater({ count }: { count: number }) {
  const map = useMap()
  const didFit = useRef(false)
  useEffect(() => {
    if (!didFit.current && count > 0) {
      // Center on continental US
      map.setView([39.5, -98.35], 4)
      didFit.current = true
    }
  }, [count, map])
  return null
}

export default function MarketMap({ vehicles, marketAverage, selectedVin }: MarketMapProps) {
  const BASE_LAT = 39.5
  const BASE_LNG = -98.35

  // Limit to 200 pins for performance
  const pinned = vehicles.slice(0, 200).map((v, i) => {
    const pos  = scatter(BASE_LAT, BASE_LNG, i)
    const diff = marketAverage ? ((v.price - marketAverage) / marketAverage) * 100 : 0
    const status: 'mine' | 'under' | 'over' | 'within' =
      v.vin === selectedVin ? 'mine'
      : diff < -5           ? 'under'
      : diff > 5            ? 'over'
      : 'within'
    return { ...v, lat: pos.lat, lng: pos.lng, status }
  })

  return (
    <div className="w-full h-full relative overflow-hidden">
      <MapContainer
        center={[BASE_LAT, BASE_LNG]}
        zoom={4}
        scrollWheelZoom
        zoomControl={false}
        className="w-full h-full"
        style={{ background: '#0d1117' }}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
          subdomains="abcd"
          maxZoom={19}
        />
        <MapUpdater count={vehicles.length} />

        {pinned.map((v) => (
          <Marker
            key={v.id}
            position={[v.lat, v.lng]}
            zIndexOffset={v.status === 'mine' ? 1000 : 0}
            icon={L.divIcon({
              className: '',
              html: markerHtml(v.price, v.status),
              iconSize:   [64, 36],
              iconAnchor: [32, 36],
            })}
          >
            <Popup
              className="dark-popup"
              closeButton={false}
              offset={[0, -6]}
            >
              <div dangerouslySetInnerHTML={{ __html: popupHtml(v, v.status) }} />
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Legend */}
      <div style={{
        position: 'absolute', bottom: 20, left: 16, zIndex: 1000,
        background: 'rgba(13,17,23,.82)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(255,255,255,.08)',
        borderRadius: 14,
        padding: '10px 14px',
        boxShadow: '0 4px 24px rgba(0,0,0,.5)',
      }}>
        <div style={{ color: '#475569', fontSize: 9, fontWeight: 700, letterSpacing: '.8px', textTransform: 'uppercase', marginBottom: 8, fontFamily: 'system-ui,sans-serif' }}>
          Price vs Market
        </div>
        {[
          { color: '#6366f1', label: 'My Vehicle' },
          { color: '#10b981', label: 'Under Market (−5%+)' },
          { color: '#f59e0b', label: 'Within ±5%' },
          { color: '#ef4444', label: 'Over Market (+5%+)' },
        ].map(({ color, label }) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 5, fontFamily: 'system-ui,sans-serif' }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: color, boxShadow: `0 0 6px ${color}` }} />
            <span style={{ color: '#94a3b8', fontSize: 10, fontWeight: 600 }}>{label}</span>
          </div>
        ))}
        <div style={{ color: '#334155', fontSize: 9, marginTop: 6, fontFamily: 'system-ui,sans-serif' }}>
          Showing {pinned.length} of {vehicles.length} listings
        </div>
      </div>

      {/* Vehicle count badge */}
      <div style={{
        position: 'absolute', top: 16, left: 16, zIndex: 1000,
        background: 'rgba(13,17,23,.82)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(255,255,255,.08)',
        borderRadius: 10,
        padding: '6px 12px',
        display: 'flex', alignItems: 'center', gap: 6,
        boxShadow: '0 4px 16px rgba(0,0,0,.4)',
        fontFamily: 'system-ui,sans-serif',
      }}>
        <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#6366f1', boxShadow: '0 0 8px #6366f1' }} />
        <span style={{ color: '#e2e8f0', fontSize: 11, fontWeight: 700 }}>
          {vehicles.length.toLocaleString()} Active Listings
        </span>
      </div>
    </div>
  )
}
