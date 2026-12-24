import { describe, expect, it } from 'vitest'
import { interestRank, orderFresh, orderRejections, seededShuffle } from '@/features/feed/order'
import type { Product } from '@/lib/types'

const at = (ms: number) => ({ toMillis: () => ms }) as unknown as Product['createdAt']
const p = (id: string, tags: string[], created = 0): Product =>
  ({ id, tags, category: tags[0] ?? 'other', vendorTags: [], createdAt: at(created) }) as unknown as Product

describe('feed order', () => {
  const interests = ['clothing', 'toys', 'decor']
  const items = [
    p('c1', ['clothing']), p('c2', ['clothing']), p('t1', ['toys']), p('d1', ['decor']),
    p('x1', ['shoes']), p('x2', ['art']), p('x3', ['bags']),
    p('new-toy', ['toys'], 5_000), p('new-art', ['art'], 5_000),
  ]

  it('shows every tag: chosen tags first, then everything else', () => {
    const out = orderFresh(items, { interests, newSince: null, seed: 42 }).map((x) => x.id)
    expect(out).toHaveLength(items.length)
    const firstOther = out.findIndex((id) => id.startsWith('x') || id === 'new-art')
    expect(out.slice(0, firstOther).every((id) => ['c1', 'c2', 't1', 'd1', 'new-toy'].includes(id))).toBe(true)
  })

  it('puts chosen-tag products added since the last visit on top', () => {
    const out = orderFresh(items, { interests, newSince: 1_000, seed: 7 }).map((x) => x.id)
    expect(out[0]).toBe('new-toy')
    // A new product outside the chosen tags does not jump the queue.
    expect(out.indexOf('new-art')).toBeGreaterThan(out.indexOf('d1'))
  })

  it('shuffles within a group, stably per session seed', () => {
    const a = orderFresh(items, { interests, newSince: null, seed: 1 }).map((x) => x.id)
    const b = orderFresh([...items].reverse(), { interests, newSince: null, seed: 1 }).map((x) => x.id)
    expect(a).toEqual(b)
    const seeds = new Set(Array.from({ length: 12 }, (_, s) => orderFresh(items, { interests, newSince: null, seed: s }).map((x) => x.id).join()))
    expect(seeds.size).toBeGreaterThan(1)
  })

  it('reviews rejections by chosen tag, first-chosen first, oldest rejection first', () => {
    const rejected = [p('x1', ['shoes']), p('d1', ['decor']), p('c2', ['clothing']), p('c1', ['clothing']), p('t1', ['toys'])]
    const when: Record<string, number> = { c1: 20, c2: 10 }
    expect(orderRejections(rejected, interests, (id) => when[id] ?? 0).map((x) => x.id)).toEqual(['c2', 'c1', 't1', 'd1', 'x1'])
  })

  it('ranks by the first chosen tag a product carries', () => {
    expect(interestRank(p('a', ['decor', 'clothing']), interests)).toBe(0)
    expect(interestRank(p('b', ['shoes']), interests)).toBe(Number.POSITIVE_INFINITY)
    expect(seededShuffle([], 3)).toEqual([])
  })
})
