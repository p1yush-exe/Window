import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '@/features/auth/AuthProvider'
import { guestSwipeIds, queueGuestSwipe } from '@/lib/guestSwipes'
import { fetchFeedPage, fetchLocalProducts, loadSwipeRows, queueGuestLike, recordLike, recordPass, undoPass, upgradeLikeToSuper, type LikeOutcome, type SwipeRow } from '@/lib/db'
import { getFeedSession } from '@/lib/feedSession'
import type { LatLng } from '@/lib/geo'
import { FEED_MIN_RESULTS, RADIUS_STEPS_KM, type LikeType, type Product, type UserProfile } from '@/lib/types'
import { telemetry } from '@/lib/telemetry'
import { orderFresh, orderRejections } from './order'
import { rankFeed, type RankedProduct } from './rank'

export interface FeedOptions {
  center: LatLng | null
  interests: string[]
  radiusKm: number | null
}

export type FeedMode = 'fresh' | 'review'

/**
 * The swipe deck. Shows every product nearby (chosen tags first, new ones on top, the rest
 * shuffled), never one already swiped; left swipes come back only in "review rejections".
 * Works the same for guests (anonymous session) and accounts.
 */
export function useFeed(profile: UserProfile | null, opts: FeedOptions) {
  const { guestUid, ensureGuest, claimVersion } = useAuth()
  const [queue, setQueue] = useState<RankedProduct[]>([])
  const [mode, setMode] = useState<FeedMode>('fresh')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [effectiveRadius, setEffectiveRadius] = useState<number | null>(opts.radiusKm)
  const [nearbyCount, setNearbyCount] = useState(0)
  const [rejectedCount, setRejectedCount] = useState(0)
  const [swipeCount, setSwipeCount] = useState(0)
  const [lastOutcome, setLastOutcome] = useState<{ product: Product; outcome: LikeOutcome; type: LikeType } | null>(null)
  const [lastPassed, setLastPassed] = useState<RankedProduct | null>(null)
  /** Every usable product nearby, swiped or not. */
  const pool = useRef<RankedProduct[]>([])
  /** The swipe table for this account or guest session. */
  const rows = useRef<Map<string, SwipeRow>>(new Map())
  const generation = useRef(0)

  const sessionUid = profile?.uid ?? guestUid
  const centerKey = opts.center ? `${opts.center.lat.toFixed(4)},${opts.center.lng.toFixed(4)}` : ''
  const interestsKey = opts.interests.join('|')

  const countRejected = useCallback(() => {
    let n = 0
    for (const p of pool.current) if (rows.current.get(p.id)?.status === 'rejected') n++
    setRejectedCount(n)
  }, [])

  const freshQueue = useCallback(() => {
    const waiting = guestSwipeIds()
    const unseen = pool.current.filter((p) => !rows.current.has(p.id) && !waiting.has(p.id))
    const { seed, newSince } = getFeedSession()
    return orderFresh(unseen, { interests: opts.interests, newSince, seed })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interestsKey])

  const load = useCallback(async () => {
    const gen = ++generation.current
    setLoading(true)
    setError(null)
    try {
      rows.current = sessionUid ? await loadSwipeRows(sessionUid) : new Map()
      const usable = (p: Product) => p.moderation !== 'hidden' && p.vendorId !== profile?.uid && p.availability !== 'out_of_stock' && !p.reserved
      const unseenCount = (list: Product[]) => list.filter((p) => !rows.current.has(p.id)).length
      let items: RankedProduct[] = []
      let radius: number | null = null
      if (opts.center) {
        const steps = opts.radiusKm ? [opts.radiusKm] : [...RADIUS_STEPS_KM]
        for (const r of steps) {
          const raw = await fetchLocalProducts(opts.center, r)
          items = rankFeed(raw.filter(usable), opts.center, r, opts.interests)
          radius = r
          if (unseenCount(items) >= FEED_MIN_RESULTS) break
        }
      } else {
        const page = await fetchFeedPage(null)
        items = page.products.filter(usable).map((p) => ({ ...p, distanceKm: Number.NaN, matchesInterests: false }))
      }
      if (gen !== generation.current) return
      pool.current = items
      setMode('fresh')
      setQueue(freshQueue())
      setNearbyCount(items.length)
      setEffectiveRadius(radius)
      countRejected()
    } catch (e) {
      if (gen === generation.current) setError(e instanceof Error ? e.message : 'Could not load products')
    } finally {
      if (gen === generation.current) setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionUid, profile?.uid, claimVersion, centerKey, interestsKey, opts.radiusKm])

  useEffect(() => {
    void load()
  }, [load])

  const take = useCallback((product: Product) => {
    setQueue((q) => q.filter((p) => p.id !== product.id))
    setSwipeCount((c) => c + 1)
  }, [])

  const mark = useCallback(
    (id: string, row: SwipeRow | null) => {
      if (row) rows.current.set(id, row)
      else rows.current.delete(id)
      countRejected()
    },
    [countRejected],
  )

  /** Left swipe: free; hidden until the shopper reviews rejections. Undoable. */
  const pass = useCallback(
    (product: RankedProduct) => {
      take(product)
      mark(product.id, { status: 'rejected', type: null, at: Date.now() })
      setLastPassed(product)
      void (async () => {
        const uid = profile?.uid ?? (await ensureGuest())
        if (uid) await recordPass(uid, product)
      })().catch(() => undefined)
    },
    [profile?.uid, ensureGuest, take, mark],
  )

  /** Puts the last left-swiped product back on top. */
  const undo = useCallback(() => {
    const product = lastPassed
    if (!product) return
    setLastPassed(null)
    mark(product.id, null)
    setQueue((q) => [product, ...q.filter((p) => p.id !== product.id)])
    setSwipeCount((c) => Math.max(0, c - 1))
    const uid = profile?.uid ?? guestUid
    if (uid) void undoPass(uid, product.id).catch(() => undefined)
  }, [lastPassed, mark, profile?.uid, guestUid])

  /** A guest liked it: kept with their guest session for review in the Bag after sign-in. */
  const keepForLater = useCallback(
    async (product: Product, type: LikeType) => {
      take(product)
      mark(product.id, { status: 'queued', type, at: Date.now() })
      const uid = await ensureGuest()
      if (uid) await queueGuestLike(uid, product, type)
      else queueGuestSwipe(product, type) // anonymous sessions unavailable: keep it in this tab
    },
    [ensureGuest, take, mark],
  )

  /** Right or super swipe for a signed-in shopper. Throws when the balance is empty. */
  const like = useCallback(
    async (product: Product, type: LikeType, as: UserProfile | null = profile): Promise<LikeOutcome> => {
      if (!as) throw new Error('Log in to like products')
      const started = performance.now()
      const outcome = await recordLike(as, product, type)
      take(product)
      mark(product.id, { status: 'accepted', type, at: Date.now() })
      if (outcome.kind === 'matched') telemetry.record('swipe_to_match_ms', performance.now() - started)
      setLastOutcome({ product, outcome, type })
      return outcome
    },
    [profile, take, mark],
  )

  /** Super swipe on a product that was just liked (pending): opens the match now. */
  const upgrade = useCallback(
    async (product: Product): Promise<LikeOutcome> => {
      if (!profile) throw new Error('Log in to super swipe')
      const outcome = await upgradeLikeToSuper(profile, product)
      setLastOutcome({ product, outcome, type: 'super' })
      return outcome
    },
    [profile],
  )

  /** Shows left-swiped products again, by chosen tag. */
  const startReview = useCallback(() => {
    const rejected = pool.current.filter((p) => rows.current.get(p.id)?.status === 'rejected')
    setLastPassed(null)
    setMode('review')
    setQueue(orderRejections(rejected, opts.interests, (id) => rows.current.get(id)?.at ?? 0))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [interestsKey])

  const exitReview = useCallback(() => {
    setLastPassed(null)
    setMode('fresh')
    setQueue(freshQueue())
  }, [freshQueue])

  return {
    queue,
    mode,
    loading,
    error,
    exhausted: !loading && queue.length === 0,
    effectiveRadius,
    nearbyCount,
    rejectedCount,
    swipeCount,
    lastOutcome,
    lastPassed,
    pass,
    undo,
    keepForLater,
    like,
    upgrade,
    startReview,
    exitReview,
    reload: load,
    dismissOutcome: () => setLastOutcome(null),
    dismissUndo: () => setLastPassed(null),
  }
}
