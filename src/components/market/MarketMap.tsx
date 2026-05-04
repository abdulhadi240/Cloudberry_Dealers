'use client'

import React, { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Fix for default marker icon in Leaflet + Next.js
const DefaultIcon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
})
L.Marker.prototype.options.icon = DefaultIcon

interface Vehicle {
  id: string;
  price: number;
  [key: string]: any;
}

interface MarketMapProps {
  vehicles: Vehicle[];
  marketAverage: number;
}

function generateScatter(baseLat: number, baseLng: number, index: number, radius: number = 0.1) {
  // Simple deterministic scatter based on index
  const angle = index * 137.5 * (Math.PI / 180);
  const r = radius * Math.sqrt(index / 10);
  return {
    lat: baseLat + r * Math.cos(angle),
    lng: baseLng + r * Math.sin(angle)
  }
}

function MapUpdater({ center }: { center: [number, number] }) {
  const map = useMap()
  useEffect(() => {
    map.setView(center)
  }, [center, map])
  return null
}

export default function MarketMap({ vehicles, marketAverage }: MarketMapProps) {
  const [center, setCenter] = useState<[number, number]>([40.7128, -74.0060])

  const mappedVehicles = vehicles.map((v, i) => {
    const loc = generateScatter(center[0], center[1], i + 1, 0.05);
    const diff = v.price - marketAverage;
    const diffPercent = marketAverage ? (diff / marketAverage) * 100 : 0;
    
    let status = 'within';
    if (diffPercent < -5) status = 'under';
    else if (diffPercent > 5) status = 'over';

    return {
      id: v.id,
      lat: loc.lat,
      lng: loc.lng,
      price: v.price,
      status,
      type: i === 0 ? 'my-store' : 'competitor', // make the first one 'my-store'
      make: v.make,
      model: v.model
    }
  });

  return (
    <div className="w-full h-full relative rounded-2xl overflow-hidden border border-slate-200">
      <MapContainer 
        center={center} 
        zoom={13} 
        scrollWheelZoom={true} 
        className="w-full h-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapUpdater center={center} />
        {mappedVehicles.map((loc) => (
          <Marker 
            key={loc.id} 
            position={[loc.lat, loc.lng]}
            icon={L.divIcon({
              className: 'custom-div-icon',
              html: `
                <div class="flex flex-col items-center">
                  <div class="px-2 py-1 rounded-full text-[10px] font-bold text-white shadow-lg ${
                    loc.type === 'my-store' ? 'bg-brand-indigo' : 
                    loc.status === 'under' ? 'bg-brand-emerald' : 
                    loc.status === 'over' ? 'bg-red-500' : 'bg-brand-amber'
                  }">
                    $${loc.price ? loc.price.toLocaleString() : '0'}
                  </div>
                  <div class="w-2 h-2 rounded-full -mt-1 shadow-md ${
                    loc.type === 'my-store' ? 'bg-brand-indigo' : 
                    loc.status === 'under' ? 'bg-brand-emerald' : 
                    loc.status === 'over' ? 'bg-red-500' : 'bg-brand-amber'
                  }"></div>
                </div>
              `,
              iconSize: [60, 30],
              iconAnchor: [30, 30]
            })}
          >
            <Popup>
              <div className="p-2">
                <p className="font-bold text-sm">{loc.type === 'my-store' ? 'My Store' : 'Competitor'}</p>
                <p className="text-xs text-slate-500">{loc.make} {loc.model}</p>
                <p className="text-xs font-bold mt-1 text-slate-900">Price: $${loc.price ? loc.price.toLocaleString() : '0'}</p>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      
      <div className="absolute top-4 right-4 z-[1000] bg-white/90 backdrop-blur-md p-3 rounded-xl border border-slate-200 shadow-xl">
        <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Map Legend</h4>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-[10px] font-medium">
            <div className="w-2 h-2 rounded-full bg-brand-indigo"></div> My Store
          </div>
          <div className="flex items-center gap-2 text-[10px] font-medium">
            <div className="w-2 h-2 rounded-full bg-brand-emerald"></div> Under Market
          </div>
          <div className="flex items-center gap-2 text-[10px] font-medium">
            <div className="w-2 h-2 rounded-full bg-brand-amber"></div> Within ±5%
          </div>
          <div className="flex items-center gap-2 text-[10px] font-medium">
            <div className="w-2 h-2 rounded-full bg-red-500"></div> Over Market
          </div>
        </div>
      </div>
    </div>
  )
}
