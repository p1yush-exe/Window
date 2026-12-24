import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Button, ErrorBanner, cx, fieldClass } from '@/components/ui'
import { ICON, MapPin } from '@/components/icons'
import { coarseLocation, DEFAULT_CENTER, getCurrentPosition, reverseGeocode, roundedPoint, searchPlace, type LatLng } from '@/lib/geo'
import type { StoreLocation } from '@/lib/types'

// Leaflet's default marker icons do not resolve under Vite; use an inline SVG pin.
const pin = L.divIcon({
  className: '',
  html: '<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#00566d;border:3px solid #fff;transform:rotate(-45deg)"></div>',
  iconSize: [28, 28],
  iconAnchor: [14, 34],
})

interface Props {
  value: StoreLocation | null
  onChange: (v: StoreLocation) => void
  /** Show the "search an area" box (shoppers); sellers usually pin their exact shop. */
  searchable?: boolean
  compact?: boolean
}

export function LocationPicker({ value, onChange, searchable = true, compact = false }: Props) {
  const mapEl = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.Marker | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [address, setAddress] = useState(value?.address ?? '')
  const [area, setArea] = useState<string | undefined>(value?.area)
  const [q, setQ] = useState('')
  const [results, setResults] = useState<StoreLocation[]>([])
  const [searching, setSearching] = useState(false)

  const selection = useRef(0)
  const [locating, setLocating] = useState(false)

  async function place(point: LatLng) {
    const request = ++selection.current
    const p = compact ? roundedPoint(point) : point
    marker.current?.setLatLng(p)
    map.current?.setView(p, Math.max(map.current.getZoom(), compact ? 13 : 15))
    if (compact) onChange(coarseLocation({ ...p, address: '' }))
    setLocating(true)
    setError(null)
    let loc: StoreLocation
    try {
      loc = await reverseGeocode(p)
    } catch {
      loc = { ...p, address: `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}` }
    }
    if (request !== selection.current) return
    if (compact) loc = coarseLocation(loc)
    setLocating(false)
    setAddress(loc.address)
    setArea(loc.area)
    onChange(loc)
  }

  async function search() {
    if (searching) return
    if (q.trim().length < 2) return setError('Enter at least two characters to search.')
    setSearching(true)
    setError(null)
    try {
      const r = await searchPlace(q.trim())
      setResults(r)
      if (!r.length) setError('No places found. Try a landmark or city name.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Search failed')
    } finally {
      setSearching(false)
    }
  }

  function pick(result: StoreLocation) {
    selection.current++
    setLocating(false)
    setError(null)
    const r = compact ? coarseLocation(result) : result
    setResults([])
    setQ('')
    setAddress(r.address)
    setArea(r.area)
    marker.current?.setLatLng(r)
    map.current?.setView(r, 14)
    onChange(r)
  }

  useEffect(() => {
    if (!mapEl.current || map.current) return
    const start = value ? { lat: value.lat, lng: value.lng } : DEFAULT_CENTER
    const m = L.map(mapEl.current, { zoomControl: true, attributionControl: true }).setView(start, value && !compact ? 16 : 13)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m)
    const mk = L.marker(start, { icon: pin, draggable: true }).addTo(m)
    mk.on('dragend', () => void place(mk.getLatLng()))
    m.on('click', (e: L.LeafletMouseEvent) => void place(e.latlng))
    map.current = m
    marker.current = mk
    setTimeout(() => m.invalidateSize(), 50)
    return () => {
      m.remove()
      map.current = null
      marker.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function locateMe() {
    setBusy(true)
    setError(null)
    try {
      const previous = selection.current
      const p = await getCurrentPosition()
      if (previous === selection.current) await place(p)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not get your location')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      {searchable && (
        <div className="relative">
          <div className="flex gap-2">
            <input
              value={q}
              onChange={(e) => { setQ(e.target.value); setResults([]) }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void search()
                }
              }}
              placeholder="Area or city"
              aria-label="Search for an area, landmark or city"
              type="search"
              enterKeyHint="search"
              className={cx(fieldClass, 'min-w-0 flex-1')}
            />
            <Button type="button" variant="secondary" onClick={() => void search()} loading={searching}>Search</Button>
          </div>
          <p className="sr-only" role="status">{results.length ? `${results.length} places found` : ''}</p>
          {results.length > 0 && (
            <ul className="absolute inset-x-0 z-[1000] mt-1 max-h-56 overflow-auto border-2 border-faded-gray bg-white">
              {results.map((r, i) => (
                <li key={i}>
                  <button type="button" onClick={() => pick(r)} className="block w-full px-3 py-2 text-left text-[14px] text-charcoal hover:bg-canvas">
                    {r.address}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <div ref={mapEl} className={cx('w-full overflow-hidden rounded border-2 border-faded-gray bg-white', compact ? 'h-48' : 'h-64')} role="region" aria-label="Map. Drag the pin or tap to choose the spot. You can also search or use GPS instead." />
      <div className="flex gap-2">
        <Button type="button" variant="secondary" className="flex-1" onClick={() => void locateMe()} loading={busy}>
          <MapPin {...ICON} size={16} /> Use my GPS location
        </Button>
      </div>
      <p role="status" className="text-[14px] text-pencil-gray">
        {locating ? 'Finding the area…' : compact && address ? <strong className="text-teal">Selected area · {address}</strong> : 'Tap the map or drag the pin to choose a spot.'}
      </p>
      <p className="text-[13px] leading-snug text-pencil-gray">Nominatim receives your search or {compact ? 'rounded' : 'exact'} pin for address lookup.</p>
      {!compact && (
        <label className="block">
          <span className="mb-1 block">Address</span>
          <textarea
            rows={2}
            value={address}
            onChange={(e) => {
              setAddress(e.target.value)
              if (value) onChange({ ...value, address: e.target.value, area })
            }}
            placeholder="Shop number, street, area"
            autoComplete="street-address"
            className={cx(fieldClass, 'h-auto py-3')}
          />
        </label>
      )}
      <ErrorBanner message={error} />
    </div>
  )
}
