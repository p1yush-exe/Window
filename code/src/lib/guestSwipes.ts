import type { LikeType, Product } from './types'

/**
 * Right swipes made before logging in. They live in sessionStorage, which behaves like a
 * session cookie: it is kept until the browser tab/session closes, but unlike a cookie it
 * is never sent to any server. After sign-in, the shopper reviews each choice in the Bag.
 */
export interface GuestSwipe {
  productId: string
  title: string
  type: LikeType
  at: number
}

const KEY = 'window.guestSwipes.v1'
const MAX = 25
const listeners = new Set<() => void>()

function store(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null
  } catch {
    return null
  }
}

export function getGuestSwipes(): GuestSwipe[] {
  try {
    const raw = store()?.getItem(KEY)
    const list = raw ? (JSON.parse(raw) as GuestSwipe[]) : []
    return Array.isArray(list) ? list.filter((s) => typeof s?.productId === 'string' && (s.type === 'swipe' || s.type === 'super')) : []
  } catch {
    return []
  }
}

function save(list: GuestSwipe[]) {
  try {
    if (list.length) store()?.setItem(KEY, JSON.stringify(list.slice(-MAX)))
    else store()?.removeItem(KEY)
  } catch {
    /* storage unavailable: the like is simply not kept */
  }
  for (const l of listeners) l()
}

/** Keeps a guest's like for this session. A later swipe on the same product replaces it. */
export function queueGuestSwipe(product: Pick<Product, 'id' | 'title'>, type: LikeType) {
  const rest = getGuestSwipes().filter((s) => s.productId !== product.id)
  save([...rest, { productId: product.id, title: product.title, type, at: Date.now() }])
}

export function removeGuestSwipes(productIds: string[]) {
  const drop = new Set(productIds)
  save(getGuestSwipes().filter((s) => !drop.has(s.productId)))
}

export const guestSwipeIds = () => new Set(getGuestSwipes().map((s) => s.productId))

export function onGuestSwipesChange(cb: () => void): () => void {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
