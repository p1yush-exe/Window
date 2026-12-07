import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AvailabilityBadge, Avatar, Button, EmptyState, ErrorBanner, Notice, ProductImage, Select, cx, LinkButton } from '@/components/ui'
import { ListSkeleton } from '@/components/Skeleton'
import { Check, HeartPlus, ICON_SM, Inbox, MessageCircle, Package, RefreshCw, ThumbsDown } from '@/components/icons'
import { useSession } from '@/features/auth/AuthProvider'
import { priceRange } from '@/features/feed/SwipeCard'
import { acceptLike, declineLike, listenMatches, listenVendorLikes, refundSuperSwipe, releaseClaim, setAvailability, uploadsLeft } from '@/lib/db'
import { timeAgo } from '@/lib/format'
import { AVAILABILITY_LABEL, type Availability, type Like, type Match, type Product } from '@/lib/types'
import { useOwnerShops, useVendor, useVendorProducts } from './useVendor'

type Tab = 'likes' | 'products' | 'chats'

const REFUND_REASONS = ['Sold offline already', 'Out of stock', 'Listing was wrong', 'Cannot meet the buyer', 'Other reason']

export function VendorHomePage() {
  const { profile } = useSession()
  const vendor = useVendor(profile.uid)
  const { shops } = useOwnerShops(profile.uid)
  const { products, error } = useVendorProducts(profile.uid)
  const [likes, setLikes] = useState<Like[] | null>(null)
  const [matches, setMatches] = useState<Match[] | null>(null)
  const [tab, setTab] = useState<Tab>('likes')
  const [toast, setToast] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [refundFor, setRefundFor] = useState<string | null>(null)
  const [refundReason, setRefundReason] = useState(REFUND_REASONS[0]!)

  useEffect(() => listenVendorLikes(profile.uid, setLikes), [profile.uid])
  useEffect(() => listenMatches(profile.uid, 'vendor', setMatches), [profile.uid])

  async function decide(like: Like, accept: boolean) {
    if (!vendor) return
    setBusyId(like.id)
    try {
      if (accept) await acceptLike(like, vendor)
      else await declineLike(like)
      setToast(accept ? `Matched with ${like.buyerName}. Chat is open.` : 'Like declined.')
      setTimeout(() => setToast(null), 2500)
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Could not update')
    } finally {
      setBusyId(null)
    }
  }

  async function release(productId: string, likeId: string) {
    setBusyId(`rel${likeId}`)
    try {
      await releaseClaim(productId)
      setToast('Product is back on the market.')
      setTimeout(() => setToast(null), 2500)
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Could not release')
    } finally {
      setBusyId(null)
    }
  }

  async function refund(like: Like) {
    setBusyId(`ref${like.id}`)
    try {
      await refundSuperSwipe(like, products?.find((p) => p.id === like.productId), refundReason)
      setRefundFor(null)
      setToast(`Super swipe returned to ${like.buyerName}. ${like.productTitle} is back on sale.`)
      setTimeout(() => setToast(null), 3500)
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Could not refund')
    } finally {
      setBusyId(null)
    }
  }

  async function changeAvailability(p: Product, value: Availability) {
    setBusyId(p.id)
    try {
      const n = await setAvailability(p, value)
      setToast(`${p.title}: ${AVAILABILITY_LABEL[value]}${n ? ` · ${n} buyer${n === 1 ? '' : 's'} notified` : ''}`)
      setTimeout(() => setToast(null), 3000)
    } catch (e) {
      setToast(e instanceof Error ? e.message : 'Could not update')
    } finally {
      setBusyId(null)
    }
  }

  if (vendor === undefined || products === null || likes === null || matches === null || shops === null) return <ListSkeleton label="your seller home" />
  const pending = likes.filter((l) => l.status === 'pending')
  const claims = likes.filter((l) => l.type === 'super' && l.status === 'accepted')
  const openClaims = claims.filter((c) => !c.refunded).length
  const unread = matches.filter((m) => (m.unread?.[profile.uid] ?? 0) > 0).length
  const shopName = (id: string) => shops.find((s) => s.id === id)?.name ?? ''

  return (
    <div className="px-4">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="label">{shops.length === 1 ? shops[0]!.name : `${shops.length} shops`}</p>
          <h1 className="truncate text-[28px] leading-tight md:text-[36px]">{vendor?.ownerName ?? profile.displayName}</h1>
          {vendor && <p className="mt-0.5 text-[13px] font-bold text-pencil-gray">{uploadsLeft(vendor)} uploads left · {vendor.tokens} tokens</p>}
        </div>
        <LinkButton to="/vendor/new" size="sm" className="shrink-0 h-10 px-2.5 text-[12px] tracking-[0.03em]">+ Add<span className="sr-only"> a product</span></LinkButton>
      </div>
      <div className="mb-4 flex border-2 border-faded-gray bg-white font-mono text-[12px] uppercase" role="tablist" aria-label="Seller home">
        {(['likes', 'products', 'chats'] as Tab[]).map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cx('min-h-11 flex-1 py-2', tab === t ? 'bg-teal text-white' : 'text-charcoal')}>
            {t}{t === 'likes' && pending.length + openClaims ? ` · ${pending.length + openClaims}` : ''}{t === 'chats' && unread ? ` · ${unread}` : ''}
          </button>
        ))}
      </div>
      <ErrorBanner message={error} />
      <Notice message={toast} />

      {tab === 'likes' && claims.length > 0 && (
        <section className="mb-4">
          <h2 className="label mb-1">Super swipes · reserved</h2>
          <p className="mb-2 text-[13px] text-pencil-gray">Can't sell one of these? Refund the super swipe. <Link to="/refunds" className="font-bold text-link underline">Refund policy</Link></p>
          <ul className="space-y-2">
            {claims.map((l) => {
              const product = products.find((x) => x.id === l.productId)
              const stillClaimed = product?.claimedBy === l.buyerUid
              const asking = refundFor === l.id
              return (
                <li key={l.id} className="flex gap-3 rounded-xl border-2 border-super bg-white p-3">
                  <ProductImage src={l.productImage} alt={l.productTitle} className="h-20 w-16 rounded-lg border-2 border-faded-gray" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 text-[15px] text-charcoal"><HeartPlus {...ICON_SM} className="text-super" /> {l.buyerName} super swiped {l.productTitle}</p>
                    <p className="text-[12px] font-bold text-pencil-gray uppercase">
                      {l.refunded ? 'Super swipe refunded' : stillClaimed ? 'Reserved · hidden from other shoppers' : 'Released'} · {timeAgo(l.createdAt)}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <LinkButton to={`/vendor/chat/${l.id}`} size="sm"><MessageCircle {...ICON_SM} aria-hidden="true" /> Chat<span className="sr-only"> with {l.buyerName} about {l.productTitle}</span></LinkButton>
                      {!l.refunded && !asking && (
                        <Button size="sm" variant="danger" onClick={() => { setRefundFor(l.id); setRefundReason(REFUND_REASONS[0]!) }}>
                          <RefreshCw {...ICON_SM} aria-hidden="true" /> Refund super swipe<span className="sr-only"> for {l.buyerName} on {l.productTitle}</span>
                        </Button>
                      )}
                      {stillClaimed && !l.refunded && !asking && (
                        <Button size="sm" variant="secondary" loading={busyId === `rel${l.id}`} onClick={() => void release(l.productId, l.id)}>
                          Put back on sale (no refund)<span className="sr-only">: {l.productTitle}</span>
                        </Button>
                      )}
                    </div>
                    {asking && (
                      <div className="mt-3 space-y-2 rounded-xl border-2 border-faded-gray bg-canvas p-3">
                        <p className="text-[14px] text-charcoal">Give {l.buyerName} their super swipe back and put {l.productTitle} back on sale. Each super swipe can be refunded once.</p>
                        <Select label="Why can't you sell it?" name={`reason-${l.id}`} value={refundReason} onChange={(e) => setRefundReason(e.target.value)}>
                          {REFUND_REASONS.map((r) => <option key={r} value={r}>{r}</option>)}
                        </Select>
                        <div className="flex gap-2">
                          <Button size="sm" loading={busyId === `ref${l.id}`} onClick={() => void refund(l)}>Confirm refund</Button>
                          <Button size="sm" variant="secondary" onClick={() => setRefundFor(null)}>Cancel</Button>
                        </div>
                      </div>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {tab === 'likes' &&
        (pending.length === 0 ? (
          <EmptyState icon={<Inbox size={28} strokeWidth={1.75} absoluteStrokeWidth />} title="No likes waiting" body="When a shopper swipes right on a product, accept it here to open a chat. Super swipes match instantly." />
        ) : (
          <ul className="space-y-3">
            {pending.map((l) => (
              <li key={l.id} className="flex gap-3 border-2 border-faded-gray p-3 bg-white">
                <ProductImage src={l.productImage} alt={l.productTitle} className="h-24 w-20 border-2 border-faded-gray" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Avatar name={l.buyerName} size={24} />
                    <p className="truncate text-[15px] text-charcoal">{l.buyerName}</p>
                    {l.type === 'super' && <HeartPlus {...ICON_SM} className="text-super" />}
                    <span className="ml-auto shrink-0 font-mono text-[11px] text-pencil-gray">{timeAgo(l.createdAt)}</span>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px] text-pencil-gray uppercase">{l.productTitle} · {shopName(l.shopId)}</p>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" loading={busyId === l.id} onClick={() => void decide(l, true)}><Check {...ICON_SM} aria-hidden="true" /> Accept &amp; chat<span className="sr-only"> with {l.buyerName} about {l.productTitle}</span></Button>
                    <Button size="sm" variant="secondary" disabled={busyId === l.id} onClick={() => void decide(l, false)}><ThumbsDown {...ICON_SM} aria-hidden="true" /> Decline<span className="sr-only"> {l.buyerName}'s like on {l.productTitle}</span></Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ))}

      {tab === 'products' &&
        (products.length === 0 ? (
          <EmptyState icon={<Package size={28} strokeWidth={1.75} absoluteStrokeWidth />} title="No products yet" body="Tap the plus button to photograph your first product." action={<LinkButton to="/vendor/new">Add a product</LinkButton>} />
        ) : (
          <ul className="space-y-3">
            {products.map((p) => (
              <li key={p.id} className="flex gap-3 border-2 border-faded-gray p-3 bg-white">
                <Link to={`/product/${p.id}`}><ProductImage src={p.imageUrls[0]} alt={p.title} className="h-24 w-20 border-2 border-faded-gray" /></Link>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] text-charcoal">{p.title}</p>
                      <p className="font-mono text-[11px] text-pencil-gray uppercase">{p.productCode} · {priceRange(p)}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <AvailabilityBadge value={p.availability} />
                      {p.claimedBy && <span className="rounded-lg bg-super px-2 py-0.5 text-[11px] font-bold text-white uppercase">Reserved</span>}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <Select aria-label={`Stock status for ${p.title}`} value={p.availability} disabled={busyId === p.id} onChange={(e) => void changeAvailability(p, e.target.value as Availability)} className="h-9 text-[12px]">
                      {(Object.keys(AVAILABILITY_LABEL) as Availability[]).map((k) => <option key={k} value={k}>{AVAILABILITY_LABEL[k]}</option>)}
                    </Select>
                    <LinkButton to={`/vendor/product/${p.id}`} variant="secondary" size="sm" aria-label={`Edit ${p.title}`}>Edit</LinkButton>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ))}

      {tab === 'chats' &&
        (matches.length === 0 ? (
          <EmptyState icon={<MessageCircle size={28} strokeWidth={1.75} absoluteStrokeWidth />} title="No chats yet" body="Accept a like, or wait for a super swipe, and the chat appears here." />
        ) : (
          <ul className="divide-y divide-faded-gray border-2 border-faded-gray">
            {matches.map((m) => {
              const n = m.unread?.[profile.uid] ?? 0
              return (
                <li key={m.id}>
                  <Link to={`/vendor/chat/${m.id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-canvas">
                    <ProductImage src={m.productImage} alt={m.productTitle} className="h-14 w-14 border-2 border-faded-gray" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-[15px] text-charcoal">{m.buyerName}</p>
                        <span className="shrink-0 font-mono text-[11px] text-pencil-gray">{timeAgo(m.lastMessageAt)}</span>
                      </div>
                      <p className="truncate font-mono text-[11px] text-pencil-gray uppercase">{m.productTitle}</p>
                      <p className={cx('truncate text-[13px]', n ? 'text-charcoal' : 'text-pencil-gray')}>{m.lastMessageText || 'Liked your product · say hi'}</p>
                    </div>
                    {n > 0 && <span className="rounded bg-teal px-1.5 py-0.5 font-mono text-[11px] text-white">{n}</span>}
                  </Link>
                </li>
              )
            })}
          </ul>
        ))}
    </div>
  )
}
