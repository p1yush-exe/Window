import { useState } from 'react'
import { motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { Link } from 'react-router'
import { ProductImage, cx } from '@/components/ui'
import { HeartPlus, ICON_SM, Store, Tag, MapPin, Rotate3d } from '@/components/icons'
import { formatPrice } from '@/lib/format'
import { formatDistance } from '@/lib/geo'
import { ReportButton } from '@/features/reports/ReportButton'
import type { FrameStyle } from '@/lib/types'
import type { RankedProduct } from './rank'

export type SwipeDirection = 'left' | 'right'

interface Props {
  product: RankedProduct
  isTop: boolean
  index: number
  onSwipe: (direction: SwipeDirection) => void
  /** Reports horizontal drag progress (-1..1) so the page can draw the side overlays. */
  onDrag?: (progress: number) => void
  frame?: FrameStyle
  badge?: string | null
}

const THRESHOLD = 110
const VELOCITY = 600

export function priceRange(p: { priceMin: number | null; priceMax: number | null; price: number | null; currency: string }) {
  if (p.priceMin !== null && p.priceMax !== null && p.priceMax !== p.priceMin) return `${formatPrice(p.priceMin, p.currency)} – ${formatPrice(p.priceMax, p.currency)}`
  const v = p.priceMin ?? p.price
  return formatPrice(v, p.currency)
}

export function SwipeCard({ product, isTop, index, onSwipe, onDrag, frame = 'none', badge }: Props) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-250, 0, 250], [-10, 0, 10])
  const likeOpacity = useTransform(x, [20, 140], [0, 1])
  const nopeOpacity = useTransform(x, [-20, -140], [0, 1])
  const [back, setBack] = useState(false)
  const [moved, setMoved] = useState(false)

  function onDragEnd(_: unknown, info: PanInfo) {
    onDrag?.(0)
    const { offset, velocity } = info
    if (offset.x > THRESHOLD || velocity.x > VELOCITY) onSwipe('right')
    else if (offset.x < -THRESHOLD || velocity.x < -VELOCITY) onSwipe('left')
    setTimeout(() => setMoved(false), 50)
  }

  const scale = 1 - index * 0.045
  const y = index * 6

  return (
    <motion.div
      className="absolute inset-0 touch-pan-y select-none"
      style={{ x, rotate, zIndex: 10 - index, pointerEvents: isTop ? undefined : 'none' }}
      initial={{ scale, y, opacity: index > 2 ? 0 : 1 }}
      animate={{ scale, y, opacity: index > 2 ? 0 : 1 }}
      variants={{
        exit: (custom: SwipeDirection | undefined) => ({
          x: custom === 'left' ? -700 : 700,
          rotate: custom === 'left' ? -20 : 20,
          opacity: 0,
          transition: { duration: 0.35, ease: 'easeOut' },
        }),
      }}
      exit="exit"
      drag={isTop && !back ? 'x' : false}
      dragElastic={0.9}
      dragConstraints={{ left: 0, right: 0 }}
      onDragStart={() => setMoved(true)}
      onDrag={(_, info) => onDrag?.(Math.max(-1, Math.min(1, info.offset.x / 160)))}
      onDragEnd={onDragEnd}
      draggable={false}
      aria-hidden={isTop ? undefined : true}
    >
      <div
        className={cx('flip h-full w-full', back && 'is-back')}
        data-depth={index}
        onPointerMove={(e) => {
          if (!isTop || moved || e.pointerType !== 'mouse') return
          const el = e.currentTarget
          const r = el.getBoundingClientRect()
          const u = (e.clientX - r.left) / r.width
          el.style.setProperty('--yaw', (u - .5) * 8 + 'deg')
          el.style.setProperty('--pitch', (.5 - (e.clientY - r.top) / r.height) * 6 + 'deg')
          el.style.setProperty('--glint', u * 120 - 10 + '%')
        }}
        onPointerLeave={(e) => {
          for (const k of ['--yaw', '--pitch', '--glint']) e.currentTarget.style.removeProperty(k)
        }}
        role={isTop ? 'button' : undefined}
        tabIndex={isTop ? 0 : -1}
        aria-pressed={isTop ? back : undefined}
        aria-label={isTop ? `${product.title}. ${back ? 'Showing price and details' : priceRange(product)}. Press to flip.` : undefined}
        onClick={() => {
          if (isTop && !moved) setBack((b) => !b)
        }}
        onKeyDown={(e) => {
          if (!isTop || e.target !== e.currentTarget) return
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setBack((b) => !b)
          }
        }}
      >
        <div className="flip-inner relative h-full w-full">
          {/* Front: image with outline, name, short description */}
          <div aria-hidden={back} className={cx('flip-face absolute inset-0 flex flex-col bg-white card-front', 'window-frame')} data-frame={frame}>
            <div className="relative min-h-0 flex-1 overflow-hidden card-photo bg-canvas">
              <ProductImage src={product.imageUrls[0]} alt={product.title} className="h-full w-full" />
              {badge && <span className="absolute top-2 left-2 rounded bg-teal px-[7px] py-[3px] font-mono text-[11px] tracking-[0.053em] text-white uppercase">{badge}</span>}
              {product.superOnly && (
                <span className="absolute top-2 right-2 flex items-center gap-1 rounded bg-white/90 px-[7px] py-[3px] font-mono text-[11px] tracking-[0.053em] text-charcoal uppercase">
                  <HeartPlus {...ICON_SM} size={12} /> Super only
                </span>
              )}
              {isTop && (
                <>
                  <motion.div style={{ opacity: likeOpacity }} className="stamp stamp-like pointer-events-none absolute top-6 left-5">LIKE</motion.div>
                  <motion.div style={{ opacity: nopeOpacity }} className="stamp stamp-nope pointer-events-none absolute top-6 right-5">NOPE</motion.div>
                </>
              )}
            </div>
            <div className="card-copy">
              <div className="card-meta"><Store size={14}/><span>{product.shopName || product.vendorName}</span>
              {Number.isFinite(product.distanceKm) && <strong><MapPin size={13}/>{formatDistance(product.distanceKm)}</strong>}</div>
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="card-title">{product.title}</h2>
              </div>
              <p className="card-desc">{product.description || product.shopName}</p>
              <div className="card-price">
                <strong className="text-[17px] text-charcoal">{priceRange(product)}</strong>
                <span><Rotate3d size={17}/> Details</span>
              </div>
            </div>
          </div>

          {/* Back: cost, full description, swipe cost */}
          <div aria-hidden={!back} className={cx('flip-face flip-back absolute inset-0 flex flex-col overflow-y-auto bg-white p-4', 'window-frame')} data-frame={frame}>
            <p className="label">{product.productCode || 'Product'}</p>
            <h2 className="mt-1 text-[24px] leading-tight text-teal!">{product.title}</h2>
            <p className="mt-3 font-mono text-[18px] text-charcoal">{priceRange(product)}</p>
            <p className="font-mono text-[11px] text-pencil-gray uppercase">{product.paymentModes?.length ? product.paymentModes.join(' · ') : 'ask the seller'}</p>
            <p className="mt-3 min-h-16 flex-1 overflow-y-auto break-words text-[15px] leading-relaxed text-charcoal">{product.description}{product.origin && <><br />Made in {product.origin}</>}{product.saleTerms && <><br />{product.saleTerms}</>}{product.sellerCare && <><br />Seller · {product.sellerCare}</>}</p>
            {product.tags?.length > 0 && (
              <p className="mt-2 flex flex-wrap gap-1.5">
                {product.tags.map((t) => (
                  <span key={t} className="flex items-center gap-1 rounded border-2 border-faded-gray px-[7px] py-[3px] font-mono text-[11px] text-charcoal uppercase"><Tag {...ICON_SM} size={11} />{t}</span>
                ))}
              </p>
            )}
            {back && <ReportButton type="product" id={product.id} label={product.title} className="mt-2 self-start" />}
            <div className="mt-3 flex items-center justify-between border-t border-faded-gray pt-3">
              <Link to={`/shop/${product.shopId}`} tabIndex={back ? 0 : -1} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} className="flex min-h-8 items-center gap-1.5 font-mono text-[12px] text-link uppercase underline">
                <Store {...ICON_SM} /> {product.shopName || product.vendorName}
              </Link>
              <span className={cx('rounded px-[7px] py-[3px] font-mono text-[11px] tracking-[0.053em] uppercase', product.superOnly ? 'bg-teal text-white' : 'border-2 border-faded-gray text-charcoal')}>
                {product.superOnly ? 'Super swipe only' : 'Costs 1 swipe'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
