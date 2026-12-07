import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Avatar, Stars } from '@/components/ui'
import { listenReviews } from '@/lib/db'
import { timeAgo } from '@/lib/format'
import type { Review } from '@/lib/types'

export function useReviews(by: { productId: string } | { vendorId: string }) {
  const [reviews, setReviews] = useState<Review[] | null>(null)
  const productId = 'productId' in by ? by.productId : null
  const vendorId = 'vendorId' in by ? by.vendorId : null
  useEffect(() => {
    const target = productId !== null ? { productId } : { vendorId: vendorId ?? '' }
    return listenReviews(target, setReviews, () => setReviews([]))
  }, [productId, vendorId])
  return reviews
}

export function ReviewList({ reviews, showProduct }: { reviews: Review[] | null; showProduct?: boolean }) {
  if (reviews === null)
    return (
      <div role="status" className="space-y-3">
        <span className="sr-only">Loading reviews…</span>
        {[0, 1].map((i) => (
          <div key={i} aria-hidden="true" className="space-y-2 rounded-2xl border-2 border-faded-gray bg-white p-3">
            <div className="skeleton h-4 w-1/3 rounded" />
            <div className="skeleton h-3 w-24 rounded" />
            <div className="skeleton h-3 w-5/6 rounded" />
          </div>
        ))}
      </div>
    )
  if (reviews.length === 0) return <p className="text-sm text-pencil-gray">No reviews yet.</p>
  return (
    <ul className="space-y-3">
      {reviews.map((r) => (
        <li key={r.id} className="rounded-2xl bg-white p-3 border-2 border-faded-gray">
          <div className="flex items-center gap-2">
            <Avatar name={r.buyerName} size={28} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{r.buyerName}</p>
              {showProduct && (
                <Link to={`/product/${r.productId}`} className="truncate text-xs text-pencil-gray underline">{r.productTitle}</Link>
              )}
            </div>
            <span className="text-xs text-pencil-gray">{timeAgo(r.createdAt)}</span>
          </div>
          <div className="mt-1">
            <Stars value={r.rating} size="sm" />
          </div>
          {r.body && <p className="mt-1 text-sm text-charcoal">{r.body}</p>}
        </li>
      ))}
    </ul>
  )
}
