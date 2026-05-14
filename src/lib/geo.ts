export const STATE_CENTERS: Record<string, [number, number]> = {
  AL: [32.8, -86.8], AK: [64.2, -153.4], AZ: [34.3, -111.1],
  AR: [34.8, -92.2], CA: [36.8, -119.4], CO: [39.0, -105.5],
  CT: [41.6, -72.7], DE: [39.0, -75.5],  FL: [27.8, -81.6],
  GA: [32.7, -83.2], HI: [20.9, -157.0], ID: [44.4, -114.5],
  IL: [40.3, -89.0], IN: [39.9, -86.3],  IA: [42.0, -93.2],
  KS: [38.5, -98.4], KY: [37.7, -84.9],  LA: [31.2, -91.8],
  ME: [45.4, -69.2], MD: [39.1, -76.8],  MA: [42.3, -71.8],
  MI: [44.3, -85.4], MN: [46.4, -93.1],  MS: [32.7, -89.7],
  MO: [38.5, -92.5], MT: [47.0, -110.0], NE: [41.5, -99.9],
  NV: [39.3, -116.6], NH: [43.7, -71.6], NJ: [40.1, -74.5],
  NM: [34.3, -106.0], NY: [42.2, -74.9], NC: [35.5, -79.8],
  ND: [47.4, -100.5], OH: [40.4, -82.9], OK: [35.6, -96.9],
  OR: [44.1, -120.5], PA: [40.9, -77.8], RI: [41.7, -71.5],
  SC: [33.9, -81.2], SD: [44.4, -100.2], TN: [35.9, -86.7],
  TX: [31.1, -99.3], UT: [39.3, -111.1], VT: [44.0, -72.7],
  VA: [37.8, -79.5], WA: [47.4, -120.6], WV: [38.6, -80.6],
  WI: [44.3, -89.8], WY: [43.0, -107.6], DC: [38.9, -77.0],
}

export function parseStateFromLocation(location: string | null | undefined): string | null {
  if (!location) return null
  const m = location.match(/,\s*([A-Z]{2})$/)
  return m ? m[1] : null
}

export function geoScatter(
  location: string | null | undefined,
  indexWithinGroup: number
): { lat: number; lng: number } {
  const state = parseStateFromLocation(location)
  const center: [number, number] = (state && STATE_CENTERS[state]) ? STATE_CENTERS[state] : [39.5, -98.35]
  const angle = indexWithinGroup * 137.508 * (Math.PI / 180)
  const r = 0.45 * Math.sqrt((indexWithinGroup + 1) / 5)
  return {
    lat: center[0] + r * Math.cos(angle),
    lng: center[1] + r * Math.sin(angle),
  }
}
