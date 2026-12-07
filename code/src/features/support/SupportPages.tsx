import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Badge, Button, Checkbox, ErrorBanner, Input, Select, Textarea, cx } from '@/components/ui'
import { ChatSkeleton, ListSkeleton } from '@/components/Skeleton'
import { ChevronLeft, CircleAlert, ICON, ICON_SM, MessageCircle, Sparkles } from '@/components/icons'
import { useSession } from '@/features/auth/AuthProvider'
import { createTicket, disputeTicketResolution, listenBuyerLikes, listenMyTickets, listenTicket, listenTicketMessages, resolveTicket, sendTicketMessage } from '@/lib/db'
import { formatClock, timeAgo } from '@/lib/format'
import { SUPPORT_EMAIL, SUPPORT_ESCALATION_HOURS } from '@/legal/policy'
import { TICKET_CATEGORIES, ticketNumber, type Like, type SupportMessage, type SupportTicket, type TicketCategory } from '@/lib/types'

const STATUS: Record<SupportTicket['status'], { label: string; tone: 'accent' | 'amber' | 'neutral' }> = {
  open: { label: 'Open', tone: 'accent' },
  escalated: { label: 'With the Window team', tone: 'amber' },
  resolved: { label: 'Resolved', tone: 'neutral' },
}

function BackHeader({ to, title }: { to: string; title: string }) {
  const navigate = useNavigate()
  return (
    <header className="flex items-center gap-3 border-b border-faded-gray bg-white px-3 py-2">
      <button type="button" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate(to))} className="flex h-11 w-11 items-center justify-center rounded border-2 border-line text-charcoal hover:bg-canvas" aria-label="Go back">
        <ChevronLeft {...ICON} />
      </button>
      <p className="truncate text-[16px] font-bold text-charcoal">{title}</p>
    </header>
  )
}

/** Help & support: past conversations plus a form to start a new one. */
export function SupportPage() {
  const { profile } = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [tickets, setTickets] = useState<SupportTicket[] | null>(null)
  const [superLikes, setSuperLikes] = useState<Like[]>([])
  const [category, setCategory] = useState<TicketCategory>((params.get('category') as TicketCategory) || (params.get('like') ? 'super_swipe_refund' : 'other'))
  const [likeId, setLikeId] = useState(params.get('like') ?? '')
  const [subject, setSubject] = useState(
    params.get('like')
      ? `Super swipe not refunded${params.get('product') ? `: ${params.get('product')}` : ''}`
      : params.get('category') === 'account_deletion'
        ? 'Please delete my account'
        : '',
  )
  const [body, setBody] = useState('')
  const [agree, setAgree] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => listenMyTickets(profile.uid, setTickets, (e) => { setError(e.message); setTickets([]) }), [profile.uid])
  useEffect(
    () => listenBuyerLikes(profile.uid, (ls) => setSuperLikes(ls.filter((l) => l.type === 'super' && l.status === 'accepted')), () => setSuperLikes([])),
    [profile.uid],
  )

  const related = superLikes.find((l) => l.id === likeId) ?? null

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (subject.trim().length < 3) return setError('Add a short subject.')
    if (body.trim().length < 5) return setError('Tell us what happened.')
    if (!agree) return setError('Tick the box to agree to how support messages are handled.')
    setBusy(true)
    try {
      const id = await createTicket(profile, {
        category,
        subject,
        body,
        relatedLikeId: category === 'super_swipe_refund' ? likeId || null : null,
        relatedProductTitle: category === 'super_swipe_refund' ? related?.productTitle ?? params.get('product') : null,
      })
      navigate(`/support/${id}`, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the conversation.')
      setBusy(false)
    }
  }

  return (
    <div className="min-h-dvh bg-canvas pt-safe pb-safe">
      <BackHeader to={profile.role === 'vendor' ? '/vendor/me' : '/me'} title="Help & support" />
      <main id="main" className="mx-auto max-w-xl px-4 py-5">
        <h1 className="text-[32px] leading-[1.1]">How can we help?</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-charcoal">
          An AI assistant replies first, using Window's policies. If it can't sort things out within {SUPPORT_ESCALATION_HOURS} hours, your conversation becomes an issue ticket for the Window team.
          See the <Link to="/refunds" className="font-bold text-link underline">refund policy</Link>.
        </p>

        <form onSubmit={submit} className="mt-5 space-y-4 rounded-xl border-2 border-faded-gray bg-white p-4" noValidate>
          <h2 className="text-[20px]">New conversation</h2>
          <Select label="What is it about?" name="category" value={category} onChange={(e) => setCategory(e.target.value as TicketCategory)}>
            {TICKET_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </Select>
          {category === 'super_swipe_refund' && (
            <Select label="Which super swipe?" name="likeId" value={likeId} onChange={(e) => setLikeId(e.target.value)}>
              <option value="">Not sure / not listed</option>
              {superLikes.map((l) => <option key={l.id} value={l.id}>{l.productTitle}{l.refunded ? ' (already refunded)' : ''}</option>)}
            </Select>
          )}
          {category === 'account_deletion' && (
            <p className="rounded-xl border-2 border-super bg-white p-3 text-[14px] text-charcoal">
              A person on the Window team checks that the request really comes from you (usually by email to the address on your account), then deletes your account, shops, listings, likes, chats and reviews. Payment records are kept as tax law requires. This can't be undone.
            </p>
          )}
          <Input label="Subject" name="subject" required maxLength={120} value={subject} onChange={(e) => setSubject(e.target.value)} />
          <Textarea
            label="What happened?"
            name="body"
            required
            rows={4}
            maxLength={2000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            hint="Don't include passwords, OTPs, card numbers or UPI PINs. We never ask for them."
          />
          <Checkbox checked={agree} onChange={setAgree} required>
            I agree that my messages are answered by an AI assistant (Google Gemini) and, if unresolved, emailed to the Window team with my name and account ID. <Link to="/privacy" className="font-bold text-link underline">Privacy policy</Link>
          </Checkbox>
          <ErrorBanner message={error} />
          <Button type="submit" className="w-full" size="lg" loading={busy}><MessageCircle {...ICON_SM} /> Start conversation</Button>
          <p className="text-[13px] text-pencil-gray">Prefer email? Write to <a className="font-bold text-link underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</p>
        </form>

        <section aria-labelledby="past" className="mt-7">
          <h2 id="past" className="mb-3 text-[22px]">Your conversations</h2>
          {tickets === null ? (
            <ListSkeleton label="your conversations" header={false} thumb={false} count={2} />
          ) : tickets.length === 0 ? (
            <p className="text-[15px] text-pencil-gray">No conversations yet.</p>
          ) : (
            <ul className="divide-y divide-faded-gray rounded-xl border-2 border-faded-gray bg-white">
              {tickets.map((t) => (
                <li key={t.id}>
                  <Link to={`/support/${t.id}`} className="flex items-start gap-3 p-4 hover:bg-canvas">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-bold text-charcoal">{t.subject}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-pencil-gray uppercase">{ticketNumber(t.id)} · {timeAgo(t.lastMessageAt ?? t.createdAt)}</p>
                    </div>
                    <Badge tone={STATUS[t.status].tone}>{STATUS[t.status].label}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}

/** One support conversation. */
export function SupportTicketPage() {
  const { ticketId = '' } = useParams()
  const { profile } = useSession()
  const [ticket, setTicket] = useState<SupportTicket | null | undefined>(undefined)
  const [messages, setMessages] = useState<SupportMessage[]>([])
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'send' | 'resolve' | 'dispute' | null>(null)
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const u1 = listenTicket(ticketId, setTicket, (e) => { setError(e.message); setTicket(null) })
    const u2 = listenTicketMessages(ticketId, setMessages, (e) => setError(e.message))
    return () => {
      u1()
      u2()
    }
  }, [ticketId])

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end' })
  }, [messages.length, ticket?.assistantTyping])

  async function act(kind: 'send' | 'resolve' | 'dispute', fn: () => Promise<void>) {
    setBusy(kind)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.')
    } finally {
      setBusy(null)
    }
  }

  async function onSend(e: FormEvent) {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setText('')
    await act('send', async () => {
      try {
        await sendTicketMessage(ticketId, body)
      } catch (err) {
        setText(body)
        throw err
      }
    })
  }

  if (ticket === undefined) return <ChatSkeleton />
  if (ticket === null || ticket.uid !== profile.uid)
    return (
      <div className="min-h-dvh bg-canvas">
        <BackHeader to="/support" title="Help & support" />
        <div className="p-6">
          <ErrorBanner message={error ?? 'This conversation does not exist or you do not have access to it.'} />
          <Link to="/support" className="mt-4 inline-block font-bold text-link underline">Back to support</Link>
        </div>
      </div>
    )

  const resolved = ticket.status === 'resolved'
  const aiClosed = resolved && ticket.resolvedBy === 'assistant'

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-canvas pt-[var(--safe-top)] pb-[var(--safe-bottom)]">
      <BackHeader to="/support" title={ticket.subject} />
      <div className="flex flex-wrap items-center gap-2 border-b border-faded-gray bg-white px-3 py-2">
        <Badge tone={STATUS[ticket.status].tone}>{STATUS[ticket.status].label}</Badge>
        <span className="font-mono text-[11px] text-pencil-gray uppercase">Ticket {ticketNumber(ticket.id)}</span>
        {ticket.relatedProductTitle && <span className="truncate font-mono text-[11px] text-pencil-gray uppercase">· {ticket.relatedProductTitle}</span>}
        {!resolved && (
          <Button size="sm" variant="secondary" className="ml-auto" loading={busy === 'resolve'} onClick={() => void act('resolve', () => resolveTicket(ticket.id))}>
            Mark as resolved
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4" aria-live="polite" aria-relevant="additions">
        {ticket.status === 'escalated' && (
          <p className="mb-3 rounded-xl border-2 border-super bg-white p-3 text-[14px] text-charcoal">
            <CircleAlert {...ICON_SM} className="mr-1 inline text-super" aria-hidden="true" />
            {ticket.disputed ? 'You reported that this was closed wrongly.' : `This wasn't resolved within ${SUPPORT_ESCALATION_HOURS} hours.`} It is now issue ticket {ticketNumber(ticket.id)} and the Window team has been emailed. They will reply here or by email.
          </p>
        )}
        <ul className="space-y-2">
          {messages.map((m) => {
            const mine = m.sender === 'customer'
            if (m.sender === 'system')
              return (
                <li key={m.id} className="py-1 text-center font-mono text-[12px] text-pencil-gray">{m.body}</li>
              )
            return (
              <li key={m.id} className={cx('flex', mine ? 'justify-end' : 'justify-start')}>
                <div className={cx('max-w-[82%] rounded-2xl px-3.5 py-2 text-[15px]', mine ? 'rounded-br-md bg-teal text-white' : 'rounded-bl-md border-2 border-faded-gray bg-white text-charcoal', m.pending && 'opacity-70')}>
                  {!mine && <p className="mb-0.5 flex items-center gap-1 font-mono text-[10px] text-pencil-gray uppercase"><Sparkles size={11} aria-hidden="true" /> Support assistant (AI)</p>}
                  <p className="break-words whitespace-pre-wrap">{m.body}</p>
                  <p className={cx('mt-0.5 text-right text-[11px]', mine ? 'text-white/85' : 'text-pencil-gray')}>
                    <span className="sr-only">{mine ? 'You' : 'Assistant'}, </span>
                    {m.pending ? 'sending…' : formatClock(m.createdAt)}
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
        {ticket.assistantTyping && (
          <p className="mt-3 font-mono text-[12px] text-pencil-gray" role="status">The assistant is writing…</p>
        )}
        <div ref={bottom} />
      </div>

      <ErrorBanner message={error} />
      {aiClosed && (
        <div className="border-t border-faded-gray bg-white px-3 py-3">
          <p className="text-[14px] text-charcoal">The assistant marked this resolved. Not fixed?</p>
          <Button variant="danger" size="sm" className="mt-2" loading={busy === 'dispute'} onClick={() => void act('dispute', () => disputeTicketResolution(ticket.id))}>
            Not resolved – report to the team
          </Button>
        </div>
      )}
      {resolved ? (
        <p className="border-t border-faded-gray bg-white px-3 py-3 text-[14px] text-pencil-gray">
          This conversation is closed. <Link to="/support" className="font-bold text-link underline">Start a new one</Link> if you need more help.
        </p>
      ) : (
        <form onSubmit={onSend} className="flex items-center gap-2 border-t border-faded-gray bg-white px-3 py-2">
          <label htmlFor="support-msg" className="sr-only">Message to support</label>
          <input
            id="support-msg"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Write a message"
            maxLength={2000}
            autoComplete="off"
            className="h-12 flex-1 rounded border-2 border-line bg-canvas px-4 text-base text-charcoal outline-none focus:border-link"
          />
          <Button type="submit" disabled={!text.trim() || busy === 'send'} className="rounded px-5">Send</Button>
        </form>
      )}
    </div>
  )
}
