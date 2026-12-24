import { describe, expect, it } from 'vitest'
import { AUTO_MATCH_PRICE_PER_DAY, countWords, fullAccess, newProductCode, priceFor, SUPER_BUNDLES, SWIPE_BUNDLES, TOKEN_BUNDLES, todayKey } from '@/lib/types'

describe('product codes and words', () => {
  it('generates WN- codes of six safe characters', () => {
    const code = newProductCode()
    expect(code).toMatch(/^WN-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/)
    expect(newProductCode()).not.toBe(code)
  })
  it('counts words', () => {
    expect(countWords('')).toBe(0)
    expect(countWords('  one two\nthree ')).toBe(3)
  })
  it('today key is YYYY-MM-DD', () => {
    expect(todayKey(new Date(2026, 9, 9))).toBe('2026-10-09')
  })
})

describe('bundle pricing', () => {
  it('swipes', () => {
    expect(SWIPE_BUNDLES.map((b) => [b.qty, b.price])).toEqual([[10, 350], [15, 950], [25, 1200]])
  })
  it('super swipes', () => {
    expect(SUPER_BUNDLES.map((b) => [b.qty, b.price])).toEqual([[5, 350], [10, 950], [15, 1200]])
  })
  it('tokens', () => {
    expect(TOKEN_BUNDLES.map((b) => [b.qty, b.price])).toEqual([[5, 499.99], [10, 999.99], [15, 1499.99], [20, 1999.99]])
  })
})

describe('server-side prices', () => {
  it('prices only things that are for sale, from the catalogue', () => {
    expect(priceFor({ kind: 'swipes', qty: 10 })).toEqual({ amount: 350, qty: 10, description: '10 swipes' })
    expect(priceFor({ kind: 'superSwipes', qty: 7 })).toBeNull()
    expect(priceFor({ kind: 'tokens', qty: 5 })?.amount).toBe(499.99)
    expect(priceFor({ kind: 'autoMatch', shopId: 's' })?.amount).toBe(AUTO_MATCH_PRICE_PER_DAY)
    expect(priceFor({ kind: 'decoration', shopId: 's', decorationId: 'frame-lime' })?.amount).toBe(149)
    expect(priceFor({ kind: 'decoration', shopId: 's', decorationId: 'free-stuff' })).toBeNull()
  })
})

describe('teen access', () => {
  it('adults and confirmed teens have full access; pending teens do not', () => {
    expect(fullAccess({ ageGroup: 'adult', guardianStatus: 'not_needed' })).toBe(true)
    expect(fullAccess({})).toBe(false)
    expect(fullAccess({ ageGroup: 'teen', guardianStatus: 'pending' })).toBe(false)
    expect(fullAccess({ ageGroup: 'teen', guardianStatus: 'verified' })).toBe(true)
    expect(fullAccess(null)).toBe(false)
  })
})
