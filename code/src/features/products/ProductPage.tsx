import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { AvailabilityBadge, Badge, EmptyState, ProductImage, Stars, LinkButton } from '@/components/ui'
import { DetailSkeleton } from '@/components/Skeleton'
import { ReportButton } from '@/features/reports/ReportButton'
import { ChevronLeft, HeartPlus, ICON, ICON_SM, Package } from '@/components/icons'
import { useAuth } from '@/features/auth/AuthProvider'
import { priceRange } from '@/features/feed/SwipeCard'
import { ReviewList, useReviews } from '@/features/reviews/ReviewList'
import { getMatch, listenProduct, ratingSummary } from '@/lib/db'
import { matchIdFor, type Match, type Product } from '@/lib/types'

export function ProductPage() {
  const { productId = '' } = useParams()
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [product, setProduct] = useState<Product | null | undefined>(undefined)
  const [match, setMatch] = useState<Match | null>(null)
  const [active, setActive] = useState(0)
  const reviews = useReviews({ productId })

  useEffect(() => listenProduct(productId, setProduct), [productId])
  const uid = profile?.uid
  useEffect(() => {
    if (!uid) return
    getMatch(matchIdFor(uid, productId)).then(setMatch).catch(() => setMatch(null))
  }, [uid, productId])

  if (product === undefined) return <DetailSkeleton label="product" />
  if (!product) return <EmptyState icon={<Package size={28} strokeWidth={1.75} absoluteStrokeWidth />} title="Product not found" body="It may have been removed by the seller." />
  const summary = ratingSummary(reviews ?? [])
  const isOwner = product.vendorId === profile?.uid
  if (product.moderation === 'hidden' && !isOwner)
    return <EmptyState icon={<Package size={28} strokeWidth={1.75} absoluteStrokeWidth />} title="Listing under review" body="This listing was reported and is hidden while the Window team checks it." />

  return (
    <div className="pt-0 pb-6">
      <div className="relative bg-canvas">
        <ProductImage src={product.imageUrls[active] ?? product.imageUrls[0]} alt={product.title} className="mx-auto aspect-[3/4] w-full max-w-md border-y border-charcoal" />
        <button type="button" onClick={() => navigate(-1)} className="absolute top-3 left-3 flex h-11 w-11 items-center justify-center rounded border-2 border-line bg-white text-charcoal" aria-label="Go back">
          <ChevronLeft {...ICON} />
        </button>
        {product.imageUrls.length > 1 && (
          <div className="absolute inset-x-0 bottom-1 flex justify-center gap-0.5" role="group" aria-label="Photos">
            {product.imageUrls.map((_, i) => (
              <button key={i} type="button" onClick={() => setActive(i)} aria-pressed={i === active} aria-label={`Photo ${i + 1} of ${product.imageUrls.length}`} className="flex h-6 min-w-6 items-center justify-center">
                <span aria-hidden="true" className={`block h-1.5 rounded-full border border-night-ink/40 ${i === active ? 'w-5 bg-teal' : 'w-1.5 bg-white'}`} />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="px-4 pt-4">
        <div className="mb-1 flex flex-wrap items-center gap-1.5">
          <AvailabilityBadge value={product.availability} />
          {product.superOnly && <Badge tone="accent"><HeartPlus {...ICON_SM} size={11} className="mr-1" />Super only</Badge>}
          {product.tags?.map((t) => <Badge key={t}>{t}</Badge>)}
        </div>
        <p className="label mt-2">{product.productCode}</p>
        <h1 className="text-[29px] leading-tight ">{product.title}</h1>
        <p className="mt-1 font-mono text-[18px] text-charcoal">{priceRange(product)}</p>
        <p className="font-mono text-[11px] text-pencil-gray uppercase">{product.paymentModes?.join(' · ') || 'ask the seller'}</p>
        <Link to={`/shop/${product.shopId}`} className="mt-2 inline-block py-1 font-mono text-[12px] text-link uppercase underline">Shop: {product.shopName || product.vendorName}</Link>
        {product.description && <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-wrap text-charcoal">{product.description}</p>}
        <dl className="mt-4 space-y-2 break-words whitespace-pre-wrap text-sm text-charcoal">
          {product.origin && <div><dt className="font-bold">Country of origin</dt><dd>{product.origin}</dd></div>}
          {product.saleTerms && <div><dt className="font-bold">Prices, delivery and returns</dt><dd>{product.saleTerms}</dd></div>}
          {product.sellerCare && <div><dt className="font-bold">Seller and customer care</dt><dd>{product.sellerCare}</dd></div>}
        </dl>

        <div className="mt-4 flex gap-2">
          {isOwner ? (
            <LinkButton to={`/vendor/product/${product.id}`} variant="secondary" className="flex-1 w-full">Edit product</LinkButton>
          ) : match ? (
            <LinkButton to={`/bag/chat/${match.id}`} className="flex-1 w-full">Open chat with seller</LinkButton>
          ) : (
            <LinkButton to="/feed" variant="secondary" className="flex-1 w-full">Find it in the feed to like &amp; chat</LinkButton>
          )}
        </div>

        {product.moderation === 'hidden' && isOwner && (
          <p className="mt-3 rounded-xl border-2 border-super bg-white p-3 text-[14px] text-charcoal">Hidden from shoppers while the Window team reviews reports about it. If you think this is a mistake, contact Help &amp; support.</p>
        )}
        {!isOwner && <ReportButton type="product" id={product.id} label={product.title} className="mt-3" />}

        <div className="mt-6 mb-2 flex items-center justify-between">
          <h2 className="text-[22px] ">Reviews</h2>
          {summary.avg !== null && <span className="flex items-center gap-1 font-mono text-[12px] text-pencil-gray"><Stars value={summary.avg} size="sm" /> {summary.avg} ({summary.count})</span>}
        </div>
        <ReviewList reviews={reviews} />
      </div>
    </div>
  )
}
