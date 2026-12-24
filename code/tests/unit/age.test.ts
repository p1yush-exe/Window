import { describe, expect, it } from 'vitest'
import { ageConsentError, ageGroupOf, emptyAgeConsent } from '@/components/AgeConsent'

describe('typed age → age group', () => {
  it('maps ages to groups at the 13 and 18 boundaries', () => {
    expect(ageGroupOf('12')).toBe('child')
    expect(ageGroupOf('13')).toBe('teen')
    expect(ageGroupOf('17')).toBe('teen')
    expect(ageGroupOf('18')).toBe('adult')
    expect(ageGroupOf('64')).toBe('adult')
  })
  it('rejects empty and impossible ages', () => {
    for (const v of ['', '0', '121', '1.5', 'abc']) expect(ageGroupOf(v)).toBeNull()
  })
  it('explains what is missing', () => {
    expect(ageConsentError(emptyAgeConsent())).toBe('Enter your age.')
    expect(ageConsentError({ ...emptyAgeConsent(), years: '200' })).toMatch(/between 1 and 120/)
    expect(ageConsentError({ ...emptyAgeConsent(), years: '15', age: 'teen' })).toMatch(/parent or guardian/)
    expect(ageConsentError({ ...emptyAgeConsent(), years: '30', age: 'adult', agree: true })).toBeNull()
  })
})
