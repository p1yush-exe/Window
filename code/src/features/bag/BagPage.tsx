import { GuestLikes } from './GuestLikes'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Avatar, EmptyState, ErrorBanner, PageHeader, ProductImage, cx, LinkButton } from '@/components/ui'
import { GridSkeleton } from '@/components/Skeleton'
import { HeartPlus, ICON_SM, MessageCircle, ShoppingBag } from '@/components/icons'
import { useSession } from '@/features/auth/AuthProvider'
import { listenBuyerLikes, listenMatches } from '@/lib/db'
import { timeAgo } from '@/lib/format'
import type { Like, Match } from '@/lib/types'

/** Everything the shopper swiped right on, and the chats that came out of it. */
export function BagPage() {
  const { profile } = useSession()
  const [tab, setTab] = useState<'likes' | 'chats'>('likes')
  const [likes, setLikes] = useState<Like[] | null>(null)
  const [matches, setMatches] = useState<Match[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const u1 = listenBuyerLikes(profile.uid, setLikes, (e) => setError(e.message))
    const u2 = listenMatches(profile.uid, 'buyer', setMatches, (e) => setError(e.message))
    return () => {
      u1()
      u2()
    }
  }, [profile.uid])

  if (!likes || !matches) return <GridSkeleton label="your bag" />
  const unread = matches.filter((m) => (m.unread?.[profile.uid] ?? 0) > 0).length
  const statusTone: Record<Like['status'], string> = { pending: 'border-2 border-faded-gray text-pencil-gray', accepted: 'bg-teal text-white', declined: 'border-2 border-faded-gray text-pencil-gray line-through' }

  return (
    <div className="px-4 pt-4">
      <PageHeader eyebrow="Your bag" title={tab === 'likes' ? 'Liked products' : 'Chats'} subtitle={`${likes.length} liked · ${matches.length} matched`} />
      <div className="mb-4 flex border-2 border-faded-gray bg-white font-mono text-[12px] uppercase" role="tablist" aria-label="Bag">
        <button type="button" role="tab" aria-selected={tab === 'likes'} onClick={() => setTab('likes')} className={cx('min-h-11 flex-1 py-2', tab === 'likes' ? 'bg-teal text-white' : 'text-charcoal')}>Liked</button>
        <button type="button" role="tab" aria-selected={tab === 'chats'} onClick={() => setTab('chats')} className={cx('min-h-11 flex-1 py-2', tab === 'chats' ? 'bg-teal text-white' : 'text-charcoal')}>
          Chats{unread ? ` · ${unread}` : ''}
          {unread ? <span className="sr-only"> unread</span> : null}
        </button>
      </div>
      <ErrorBanner message={error} />
      {tab === 'likes' && <GuestLikes key={profile.uid} />}

      {tab === 'likes' &&
        (likes.length === 0 ? (
          <EmptyState icon={<ShoppingBag size={28} strokeWidth={1.75} absoluteStrokeWidth />} title="No likes sent yet" body="Swipe right on products you like. Sellers accept your like and a chat opens." action={<LinkButton to="/feed">Start swiping</LinkButton>} />
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {likes.map((l) => (
              <li key={l.id} className="border-2 border-faded-gray bg-white">
                <Link to={`/product/${l.productId}`} className="block">
                  <ProductImage src={l.productImage} alt={l.productTitle} className="aspect-[3/4] w-full" />
                </Link>
                <div className="p-2.5">
                  <div className="mb-1 flex items-center gap-1">
                    <span className={cx('rounded px-[6px] py-[2px] font-mono text-[11px] uppercase', l.refunded ? 'border-2 border-faded-gray text-pencil-gray' : statusTone[l.status])}>
                      {l.refunded ? 'Refunded' : l.reservationActive ? 'Reserved' : l.status === 'accepted' ? 'Matched' : l.status === 'pending' ? 'Waiting' : 'Declined'}
                    </span>
                    {l.type === 'super' && <HeartPlus {...ICON_SM} size={12} className="text-super" aria-label="Super swipe" role="img" />}
                  </div>
                  <p className="line-clamp-1 text-[14px] text-charcoal">{l.productTitle}</p>
                  {l.status === 'accepted' && (
                    <LinkButton to={`/bag/chat/${l.id}`} variant="secondary" size="sm" className="mt-2 w-full"><MessageCircle {...ICON_SM} aria-hidden="true" /> Chat<span className="sr-only"> with the seller about {l.productTitle}</span></LinkButton>
                  )}
                  {l.type === 'super' && l.status === 'accepted' && !l.refunded && (
                    <Link to={`/support?like=${encodeURIComponent(l.id)}&product=${encodeURIComponent(l.productTitle)}`} className="mt-2 block py-1 text-[12px] font-bold text-link underline">
                      Couldn't buy it? Get your super swipe back
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ))}

      {tab === 'chats' &&
        (matches.length === 0 ? (
          <EmptyState icon={<MessageCircle size={28} strokeWidth={1.75} absoluteStrokeWidth />} title="No chats yet" body="When a seller accepts your like, or you super swipe, the chat appears here." />
        ) : (
          <ul className="divide-y divide-faded-gray border-2 border-faded-gray">
            {matches.map((m) => {
              const n = m.unread?.[profile.uid] ?? 0
              return (
                <li key={m.id}>
                  <Link to={`/bag/chat/${m.id}`} className="flex items-center gap-3 px-3 py-3 hover:bg-canvas">
                    <div className="relative">
                      <ProductImage src={m.productImage} alt={m.productTitle} className="h-14 w-14 border-2 border-faded-gray" />
                      <div className="absolute -right-1 -bottom-1"><Avatar name={m.shopName || m.vendorName} size={20} /></div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className={cx('truncate text-[15px]', n ? 'text-charcoal' : 'text-charcoal/90')}>{m.shopName || m.vendorName}</p>
                        <span className="shrink-0 font-mono text-[11px] text-pencil-gray">{timeAgo(m.lastMessageAt)}</span>
                      </div>
                      <p className="truncate font-mono text-[11px] text-pencil-gray uppercase">{m.productTitle}</p>
                      <p className={cx('truncate text-[13px]', n ? 'text-charcoal' : 'text-pencil-gray')}>{m.lastMessageText || 'Say hi to the seller'}</p>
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
