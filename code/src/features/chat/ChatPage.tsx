import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { AvailabilityBadge, Avatar, Button, ErrorBanner, ProductImage, cx } from '@/components/ui'
import { ChatSkeleton } from '@/components/Skeleton'
import { ReportButton } from '@/features/reports/ReportButton'
import { useSession } from '@/features/auth/AuthProvider'
import { changeBlock, watchBlock, listenMatch, listenMessages, markMatchRead, sendMessage } from '@/lib/db'
import { formatClock } from '@/lib/format'
import { telemetry } from '@/lib/telemetry'
import { fullAccess, type Match, type Message } from '@/lib/types'
import { ReviewPrompt } from '@/features/reviews/ReviewPrompt'
import { ChevronLeft, ICON } from '@/components/icons'

export function ChatPage() {
  const { matchId = '' } = useParams()
  const { profile } = useSession()
  const [match, setMatch] = useState<Match | null | undefined>(undefined)
  const [messages, setMessages] = useState<Message[]>([])
  const [error, setError] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const peer = match && (profile.uid === match.vendorId ? match.buyerUid : match.vendorId)
  useEffect(() => peer ? watchBlock(profile.uid, peer, setBlocked) : undefined, [profile.uid, peer])
  const bottom = useRef<HTMLDivElement>(null)
  const seen = useRef<Set<string>>(new Set())
  const mounted = useRef(0)

  useEffect(() => {
    mounted.current = Date.now()
    const u1 = listenMatch(matchId, setMatch, (e) => setError(e.message))
    const u2 = listenMessages(
      matchId,
      (msgs) => {
        // Delivery metric: messages from the other party that arrived after this screen opened.
        for (const m of msgs) {
          if (m.pending || seen.current.has(m.id)) continue
          seen.current.add(m.id)
          if (m.senderUid !== profile.uid && m.clientTs > mounted.current) {
            telemetry.record('message_delivery_ms', Date.now() - m.clientTs)
          }
        }
        setMessages(msgs)
      },
      (e) => setError(e.message),
    )
    return () => {
      u1()
      u2()
    }
  }, [matchId, profile.uid])

  useEffect(() => {
    if (match && (match.unread?.[profile.uid] ?? 0) > 0) void markMatchRead(match.id, profile.uid).catch(() => undefined)
  }, [match, profile.uid])

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' })
  }, [messages.length])

  async function onSend(e: FormEvent) {
    e.preventDefault()
    const body = text.trim()
    if (!body || !match) return
    setText('')
    setSending(true)
    try {
      await sendMessage(match, profile.uid, body)
    } catch {
      setError('Could not send. Check your connection or whether contact is available.')
      setText(body)
    } finally {
      setSending(false)
    }
  }

  if (match === undefined) return <ChatSkeleton />
  if (match === null)
    return (
      <div className="p-6">
        <ErrorBanner message="This chat does not exist or you do not have access to it." />
        <Link to="/bag" className="mt-4 inline-block py-2 text-sm font-bold text-link underline">Back to your bag</Link>
      </div>
    )

  const isVendor = profile.uid === match.vendorId
  const other = isVendor ? match.buyerName : match.shopName || match.vendorName
  const otherLink = isVendor ? `/product/${match.productId}` : `/shop/${match.shopId}`
  const backLink = isVendor ? '/vendor/home' : '/bag'

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-canvas pt-[var(--safe-top)] pb-[var(--safe-bottom)]">
      <header className="flex items-center gap-3 border-b border-faded-gray bg-white px-3 py-2">
        <Link to={backLink} className="flex h-11 w-11 items-center justify-center rounded border-2 border-line text-charcoal hover:bg-canvas" aria-label={isVendor ? 'Back to seller home' : 'Back to your bag'}>
          <ChevronLeft {...ICON} />
        </Link>
        <Link to={otherLink} className="flex min-w-0 flex-1 items-center gap-3" aria-label={isVendor ? `${other}, about ${match.productTitle}. View product` : `${other}. View shop`}>
          <Avatar name={other} size={36} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{other}</p>
            <p className="truncate text-xs text-pencil-gray">{match.productTitle}</p>
          </div>
        </Link>
        <Link to={`/product/${match.productId}`} className="flex items-center gap-2" aria-label={`View ${match.productTitle}`}>
          <AvailabilityBadge value={match.productAvailability ?? 'in_stock'} />
          <ProductImage src={match.productImage} alt={match.productTitle} className="h-10 w-10 rounded-lg" />
        </Link>
      </header>

      <div className="flex items-center justify-between border-b border-faded-gray bg-white px-3">
        <button type="button" className="min-h-11 text-sm font-bold text-link underline" onClick={() => {
          if (peer) void changeBlock(profile.uid, peer, !blocked).catch(() => setError('Could not change block settings. Try again.'))
        }}>{blocked ? 'Unblock user' : 'Block user'}</button>
        <ReportButton type="user" id={isVendor ? match.buyerUid : match.vendorId} label={other} />
      </div>
      <h1 className="sr-only">Chat with {other} about {match.productTitle}</h1>
      <div className="flex-1 overflow-y-auto px-3 py-4" role="log" aria-live="polite" aria-label="Messages">
        <ErrorBanner message={error} />
        {messages.length === 0 && (
          <div className="mx-auto max-w-xs py-10 text-center text-sm text-pencil-gray">
            {isVendor ? `${match.buyerName} is interested in ${match.productTitle}. Say hello!` : `Ask ${match.vendorName} about price, sizes or availability.`}
          </div>
        )}
        {match.autoMessage && (
          <div className="mb-3 flex justify-start">
            <div className="max-w-[78%] border-2 border-faded-gray bg-canvas px-3.5 py-2 text-sm text-charcoal">
              <p className="mb-1 font-mono text-[11px] text-pencil-gray uppercase">Auto message from {match.shopName || match.vendorName}</p>
              <p className="whitespace-pre-wrap">{match.autoMessage}</p>
            </div>
          </div>
        )}
        <ul className="space-y-1.5">
          {messages.map((m, i) => {
            const mine = m.senderUid === profile.uid
            const prev = messages[i - 1]
            const grouped = prev && prev.senderUid === m.senderUid
            return (
              <li key={m.id} className={cx('flex', mine ? 'justify-end' : 'justify-start', grouped ? '' : 'mt-3')}>
                <div
                  className={cx(
                    'max-w-[78%] rounded-2xl px-3.5 py-2 text-sm',
                    mine ? 'rounded-br-md bg-teal text-white' : 'rounded-bl-md bg-white text-charcoal border-2 border-faded-gray',
                    m.pending && 'opacity-70',
                  )}
                >
                  <p className="break-words whitespace-pre-wrap">{m.body}</p>
                  <p className={cx('mt-0.5 text-right text-[11px]', mine ? 'text-white/85' : 'text-pencil-gray')}>
                    <span className="sr-only">{mine ? 'You' : other}, </span>
                    {m.pending ? 'sending…' : formatClock(m.createdAt)}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
        <div ref={bottom} />
      </div>

      {!isVendor && messages.length >= 2 && <ReviewPrompt match={match} />}

      {blocked ? <p className="bg-white p-4">You blocked this user. New messages are disabled in both directions.</p> : !fullAccess(profile) ? (
        <p className="border-t border-faded-gray bg-white px-3 py-3 text-[14px] text-charcoal">You can send messages once your parent or guardian confirms your account.</p>
      ) : (
      <form onSubmit={onSend} className="flex items-center gap-2 border-t border-faded-gray bg-white px-3 py-2">
        <label htmlFor="chat-msg" className="sr-only">Message to {other}</label>
        <input
          id="chat-msg"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write a message"
          maxLength={2000}
          className="h-12 flex-1 rounded border-2 border-line bg-canvas px-4 text-base text-charcoal outline-none focus:border-link"
          autoComplete="off"
        />
        <Button type="submit" disabled={!text.trim() || sending} className="rounded px-5">
          Send
        </Button>
      </form>
      )}
    </div>
  )
}
