import { useId, useState } from 'react'
import { motion } from 'motion/react'
import { Link } from 'react-router'
import { Button, ErrorBanner, cx } from '@/components/ui'
import { useDialog } from '@/components/useDialog'
import { Heart, HeartPlus, ICON, X } from '@/components/icons'
import { useSession } from '@/features/auth/AuthProvider'
import { buy as buyItem } from '@/lib/payments'
import { SUPER_BUNDLES, SWIPE_BUNDLES, type Bundle } from '@/lib/types'

const rupees = (v: number) => `₹${v.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })}`

/**
 * The price actually charged, plus the honest per-item cost. No struck-through
 * "list prices": Window never sold bundles at those prices, so showing them as a
 * discount would be a misleading reference price.
 */
export function Price({ bundle, unit, className }: { bundle: Bundle; unit?: string; className?: string }) {
  return (
    <span className={cx('font-mono text-[13px]', className)}>
      <span className="text-charcoal">{rupees(bundle.price)}</span>
      {unit && <span className="ml-2 text-pencil-gray">{rupees(Math.round((bundle.price / bundle.qty) * 100) / 100)} per {unit}</span>}
    </span>
  )
}

/** Checkout for swipe and super-swipe bundles with Razorpay support. */
export function BuySwipesSheet({ kind: initialKind, onClose }: { kind: 'swipes' | 'superSwipes'; onClose: () => void }) {
  const { profile } = useSession()
  const [kind, setKind] = useState<'swipes' | 'superSwipes'>(initialKind)
  const bundles = kind === 'swipes' ? SWIPE_BUNDLES : SUPER_BUNDLES
  const [busy, setBusy] = useState<number | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const ref = useDialog<HTMLDivElement>(true, onClose)
  const titleId = useId()
  const unit = kind === 'swipes' ? 'swipe' : 'super swipe'

  async function buy(b: Bundle) {
    setBusy(b.qty)
    setError(null)
    setDone(null)
    try {
      const result = await buyItem({ kind, qty: b.qty }, profile)
      if (result === 'credited') setDone(`Added ${b.qty} ${kind === 'swipes' ? 'swipes' : 'super swipes'}.`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Purchase failed')
    } finally {
      setBusy(null)
    }
  }

  return (
    <>
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-night-ink/60" onClick={onClose} aria-hidden="true" />
      <motion.div
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 28, stiffness: 300 }}
        className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[90dvh] max-w-md overflow-y-auto rounded-t-2xl border-t md:rounded-2xl border-faded-gray bg-white p-5 pb-[calc(1.25rem+var(--safe-bottom))] md:top-1/2 md:bottom-auto md:-translate-y-1/2 md:border"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={ref}
      >
        {profile.ageGroup !== 'adult' && <p className="mb-4 text-sm">Only adult accounts can buy bundles.</p>}
        <div className="mb-4 flex overflow-hidden rounded-xl border-2 border-faded-gray bg-white font-mono text-[12px] uppercase" role="tablist" aria-label="What to buy">
          <button type="button" role="tab" aria-selected={kind === 'swipes'} onClick={() => setKind('swipes')} className={cx('flex min-h-11 flex-1 items-center justify-center gap-2 py-2', kind === 'swipes' ? 'bg-teal text-white' : 'text-charcoal')}><Heart {...ICON} size={14} aria-hidden="true" /> Swipes</button>
          <button type="button" role="tab" aria-selected={kind === 'superSwipes'} onClick={() => setKind('superSwipes')} className={cx('flex min-h-11 flex-1 items-center justify-center gap-2 py-2', kind === 'superSwipes' ? 'bg-teal text-white' : 'text-charcoal')}><HeartPlus {...ICON} size={14} /> Super swipes</button>
        </div>
        <div className="flex items-start justify-between">
          <div>
            <p className="label">Swipe shop</p>
            <h2 id={titleId} className="mt-1 flex items-center gap-2 text-[29px] leading-none">
              {kind === 'swipes' ? <Heart {...ICON} size={24} /> : <HeartPlus {...ICON} size={24} className="text-super" />}
              {kind === 'swipes' ? profile.swipes : profile.superSwipes} left
            </h2>
            <p className="mt-2 text-[14px] text-pencil-gray">
              {kind === 'swipes' ? 'You get 5 free swipes every day. A right swipe costs one.' : 'A super swipe claims the product: instant match, even on super-only listings.'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded border-2 border-line bg-white text-charcoal" aria-label="Close the swipe shop">
            <X {...ICON} size={16} aria-hidden="true" />
          </button>
        </div>
        <ul className="mt-4 divide-y divide-faded-gray border-y border-faded-gray">
          {bundles.map((b) => (
            <li key={b.qty} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="font-mono text-[14px] text-charcoal">{b.qty} {kind === 'swipes' ? 'swipes' : 'super swipes'}</p>
                <Price bundle={b} unit={unit} />
              </div>
              <Button size="sm" disabled={profile.ageGroup !== 'adult' || busy !== null} loading={busy === b.qty} onClick={() => void buy(b)}>
                Buy<span className="sr-only"> {b.qty} {kind === 'swipes' ? 'swipes' : 'super swipes'} for</span> · {rupees(b.price)}
              </Button>
            </li>
          ))}
        </ul>
        <p role="status" className={done ? 'mt-3 font-mono text-[12px] text-link' : 'sr-only'}>{done ?? ''}</p>
        <ErrorBanner message={error} />
        <p className="mt-3 font-mono text-[11px] text-pencil-gray uppercase">
          {import.meta.env.MODE === 'preview' ? 'Offline preview · Payments disabled' : 'Payments processed by Razorpay'}
        </p>
        <p className="mt-1 text-[13px] text-pencil-gray">
          Credits can't be exchanged for cash. A super swipe you couldn't use is refunded under the <Link to="/refunds" className="font-bold text-link underline" onClick={onClose}>refund policy</Link>.
        </p>
      </motion.div>
    </>
  )
}
