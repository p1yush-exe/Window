import { describe, expect, it, vi } from 'vitest'
import { coarseLocation, reverseGeocode, roundedPoint } from '@/lib/geo'

describe('shopper location minimisation', () => {
  const gps = { lat: 30.33981, lng: 76.38691 }

  it('retains the locality without the building or street', () => {
    expect(coarseLocation({ ...gps, address: '12 Example Road, Patiala', area: 'Patiala' }))
      .toEqual({ lat: 30.34, lng: 76.39, address: 'Patiala', area: 'Patiala' })
  })

  it.each(['12 Example Road', '30.33981, 76.38691'])('discards the fallback address %s', (address) => {
    const saved = coarseLocation({ ...gps, address })
    expect(saved).toEqual({ lat: 30.34, lng: 76.39, address: '30.34, 76.39' })
    expect(coarseLocation(saved)).toEqual(saved)
  })

  it('uses the city instead of a street and sends only the supplied rounded coordinates', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      Response.json({ address: { road: 'Example Road', city: 'Patiala' } }),
    )
    try {
      const result = await reverseGeocode(roundedPoint(gps))
      const params = new URL(String(fetchMock.mock.calls[0]![0])).searchParams
      expect([params.get('lat'), params.get('lon')]).toEqual(['30.34', '76.39'])
      expect(result.area).toBe('Patiala')
    } finally {
      fetchMock.mockRestore()
    }
  })
})
