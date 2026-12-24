/**
 * One feed "session" per browser session: a shuffle seed, and when the previous visit
 * started (so products added since then can go on top of the stack).
 * The seed lives in sessionStorage; the last-visit time in localStorage (strictly
 * necessary for the feed; never sent anywhere).
 */
const SESSION_KEY = 'window.feed.session.v1'
const LAST_VISIT_KEY = 'window.feed.lastVisit.v1'

export interface FeedSession {
  seed: number
  /** Start of the previous visit, or null on the first visit on this device. */
  newSince: number | null
}

let cached: FeedSession | null = null

export function getFeedSession(now = Date.now()): FeedSession {
  if (cached) return cached
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (raw) {
      const s = JSON.parse(raw) as FeedSession
      if (typeof s.seed === 'number') return (cached = { seed: s.seed, newSince: typeof s.newSince === 'number' ? s.newSince : null })
    }
    const last = Number(localStorage.getItem(LAST_VISIT_KEY))
    const session: FeedSession = { seed: Math.floor(Math.random() * 2 ** 31), newSince: Number.isFinite(last) && last > 0 ? last : null }
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
    localStorage.setItem(LAST_VISIT_KEY, String(now))
    return (cached = session)
  } catch {
    return (cached = { seed: 1, newSince: null })
  }
}

/** For tests. */
export function resetFeedSessionCache() {
  cached = null
}
