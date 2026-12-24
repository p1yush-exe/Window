import { useId, useState, type FormEvent } from 'react'
import { SUPPORT_EMAIL } from '@/legal/policy'
import { Button, ErrorBanner, Textarea, cx } from '@/components/ui'
import { CircleAlert, ICON_SM } from '@/components/icons'
import { useDialog } from '@/components/useDialog'
import { useAuth } from '@/features/auth/AuthProvider'
import { createReport } from '@/lib/db'
import { REPORT_REASONS, type ReportReason, type ReportTarget } from '@/lib/types'

const NOUN: Record<ReportTarget, string> = { product: 'listing', shop: 'shop', user: 'person' }

/**
 * "Report" for listings, shops and people. One report per person per thing; the Window
 * team is emailed, and a listing reported by 3 different people is hidden until reviewed.
 */
export function ReportButton({ type, id, label, className }: { type: ReportTarget; id: string; label: string; className?: string }) {
  const { profile } = useAuth()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState<ReportReason | null>(null)
  const [details, setDetails] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const ref = useDialog<HTMLDivElement>(open, () => setOpen(false))
  const titleId = useId()
  const group = useId()

  if (profile?.uid === id) return null

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!profile) return
    if (!reason) return setError('Choose a reason.')
    setBusy(true)
    setError(null)
    try {
      await createReport(profile.uid, { type, id, label }, reason, details)
      setDone(true)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      setError(/permission|exists/i.test(msg) ? 'You already reported this. The Window team is looking at it.' : 'Could not send the report. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          if (!profile) {
            window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Window report – ' + type + ' ' + id)}`
            return
          }
          setOpen(true)
          setDone(false)
          setError(null)
        }}
        onKeyDown={(e) => e.stopPropagation()}
        className={cx('inline-flex min-h-8 items-center gap-1 text-[13px] font-bold text-pencil-gray underline', className)}
      >
        <CircleAlert {...ICON_SM} size={14} aria-hidden="true" /> {profile ? 'Report' : 'Report by email'}<span className="sr-only"> this {NOUN[type]}: {label}</span>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-[70] bg-night-ink/50" onClick={() => setOpen(false)} aria-hidden="true" />
          <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="fixed inset-x-3 top-1/2 z-[71] mx-auto max-h-[90dvh] max-w-md -translate-y-1/2 overflow-y-auto rounded-2xl border-2 border-charcoal bg-white p-5" onClick={(e) => e.stopPropagation()}>
            {done ? (
              <div role="status">
                <h2 id={titleId} className="text-[22px] leading-tight">Thanks for reporting</h2>
                <p className="mt-2 text-[15px] text-charcoal">The Window team will review this {NOUN[type]}. Listings reported by several people are hidden while we check.</p>
                <Button className="mt-4 w-full" onClick={() => setOpen(false)}>Close</Button>
              </div>
            ) : (
              <form onSubmit={submit} className="space-y-3">
                <h2 id={titleId} className="text-[22px] leading-tight">Report this {NOUN[type]}</h2>
                <p className="text-[14px] text-pencil-gray">{label}</p>
                <fieldset>
                  <legend className="label mb-1.5">What's wrong? *</legend>
                  <div className="space-y-1.5">
                    {REPORT_REASONS.map((r) => (
                      <label key={r} className="flex min-h-10 cursor-pointer items-center gap-2 text-[15px] text-charcoal">
                        <input type="radio" name={group} checked={reason === r} onChange={() => setReason(r)} className="h-4 w-4 accent-teal" />
                        {r}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <Textarea label="Anything else? (optional)" name="details" rows={3} maxLength={1000} value={details} onChange={(e) => setDetails(e.target.value)} hint="If someone is in danger, contact local emergency services first." />
                <ErrorBanner message={error} />
                <div className="flex gap-2">
                  <Button type="submit" variant="danger" loading={busy} className="flex-1">Send report</Button>
                  <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
                </div>
              </form>
            )}
          </div>
        </>
      )}
    </>
  )
}
