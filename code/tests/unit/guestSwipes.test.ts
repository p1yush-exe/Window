import { beforeEach, describe, expect, it } from 'vitest'
import { getGuestSwipes, guestSwipeIds, onGuestSwipesChange, queueGuestSwipe, removeGuestSwipes } from '@/lib/guestSwipes'

describe('guest likes kept for the session', () => {
  beforeEach(() => sessionStorage.clear())

  it('keeps likes in order, one per product, in sessionStorage only', () => {
    queueGuestSwipe({ id: 'a', title: 'Kurta' }, 'swipe')
    queueGuestSwipe({ id: 'b', title: 'Boots' }, 'super')
    queueGuestSwipe({ id: 'a', title: 'Kurta' }, 'super')
    expect(getGuestSwipes().map((s) => [s.productId, s.type])).toEqual([['b', 'super'], ['a', 'super']])
    expect(localStorage.getItem('window.guestSwipes.v1')).toBeNull()
    expect(guestSwipeIds()).toEqual(new Set(['a', 'b']))
  })

  it('removes sent likes and tells listeners', () => {
    let calls = 0
    const off = onGuestSwipesChange(() => calls++)
    queueGuestSwipe({ id: 'a', title: 'Kurta' }, 'swipe')
    removeGuestSwipes(['a'])
    off()
    expect(getGuestSwipes()).toEqual([])
    expect(sessionStorage.getItem('window.guestSwipes.v1')).toBeNull()
    expect(calls).toBe(2)
  })

  it('ignores corrupted storage', () => {
    sessionStorage.setItem('window.guestSwipes.v1', '{not json')
    expect(getGuestSwipes()).toEqual([])
  })
})
