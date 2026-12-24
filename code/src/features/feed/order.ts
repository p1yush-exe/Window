/**
 * Feed order. Every tag is shown; the shopper's chosen tags only decide what comes first.
 *
 *   1. Products in a chosen tag that are new since the last visit (top of the stack).
 *   2. The rest of the chosen-tag products, shuffled.
 *   3. Everything else nearby, shuffled.
 *
 * The shuffle is seeded per browser session, so the stack doesn't jump around when the
 * feed reloads within a session, but feels fresh next time.
 *
 * Rejected products (left swipes) never appear here; they come back only through
 * "Review rejections", ordered by the shopper's chosen tags (first-chosen tag first).
 */
import type { Product } from '@/lib/types'

type Taggable = Pick<Product, 'tags' | 'category' | 'vendorTags'>

/** Tags a product is known by: its own tags, its category and its shop's tags. */
export function productTags(p: Taggable): string[] {
  return [...(p.tags ?? []), p.category, ...(p.vendorTags ?? [])].filter(Boolean).map((t) => t.toLowerCase())
}

/** Position of the first chosen tag the product carries (0 = first chosen), or Infinity. */
export function interestRank(p: Taggable, interests: string[]): number {
  const tags = new Set(productTags(p))
  const i = interests.findIndex((t) => tags.has(t.toLowerCase()))
  return i === -1 ? Number.POSITIVE_INFINITY : i
}

export const isPreferred = (p: Taggable, interests: string[]) => Number.isFinite(interestRank(p, interests))

/** Small, fast seeded PRNG (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Fisher–Yates with a seed mixed with each item's id, so order is stable for a seed. */
export function seededShuffle<T extends { id: string }>(items: T[], seed: number): T[] {
  const sorted = [...items].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const rand = rng(seed)
  for (let i = sorted.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[sorted[i], sorted[j]] = [sorted[j]!, sorted[i]!]
  }
  return sorted
}

const createdMs = (p: Pick<Product, 'createdAt'>) => {
  const c = p.createdAt as unknown as { toMillis?: () => number } | Date | null
  if (!c) return 0
  if (c instanceof Date) return c.getTime()
  return typeof c.toMillis === 'function' ? c.toMillis() : 0
}

export interface OrderOptions {
  interests: string[]
  /** Start of the previous visit; products created after it count as new. null on a first visit. */
  newSince: number | null
  seed: number
}

export function orderFresh<T extends Product>(products: T[], o: OrderOptions): T[] {
  const fresh: T[] = []
  const preferred: T[] = []
  const rest: T[] = []
  for (const p of products) {
    if (!isPreferred(p, o.interests)) rest.push(p)
    else if (o.newSince !== null && createdMs(p) > o.newSince) fresh.push(p)
    else preferred.push(p)
  }
  return [...seededShuffle(fresh, o.seed), ...seededShuffle(preferred, o.seed + 1), ...seededShuffle(rest, o.seed + 2)]
}

/** Rejections to review: by chosen tag (first-chosen first), then the oldest rejection first. */
export function orderRejections<T extends Product>(products: T[], interests: string[], rejectedAt: (id: string) => number): T[] {
  return [...products].sort((a, b) => interestRank(a, interests) - interestRank(b, interests) || rejectedAt(a.id) - rejectedAt(b.id))
}
