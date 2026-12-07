import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Button } from '@/components/ui'
import { getStorageChoice, onStorageChoiceChange, setStorageChoice } from '@/lib/consent'

/**
 * First-visit storage notice. Window sets no cookies and runs no trackers, so there is
 * nothing to "accept" for the app to work; the only choice is the optional on-device
 * metrics. Both buttons are equal weight so neither choice is nudged.
 */
export function ConsentBanner() {
  const [open, setOpen] = useState(() => getStorageChoice() === null)
  const { pathname } = useLocation()
  useEffect(() => onStorageChoiceChange(() => setOpen(getStorageChoice() === null)), [])
  if (!open || pathname.startsWith('/privacy')) return null

  return (
    <section
      aria-labelledby="consent-title"
      className="fixed inset-x-3 bottom-[calc(var(--safe-bottom)+76px)] z-[60] mx-auto max-w-md rounded-xl border-2 border-charcoal bg-white p-4"
    >
      <h2 id="consent-title" className="text-[18px] leading-tight text-charcoal">No ads, no tracking</h2>
      <p className="mt-1.5 text-[14px] leading-snug text-charcoal">
        Window has no ads, no tracking cookies and no analytics. It keeps only what it needs to work here: your sign-in, area and interests.
        You can also let it save speed measurements on this device for the metrics screen. They are never sent anywhere.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <Button variant="secondary" size="sm" className="w-full sm:flex-1" onClick={() => setStorageChoice(false)}>Only what's needed</Button>
        <Button variant="secondary" size="sm" className="w-full sm:flex-1" onClick={() => setStorageChoice(true)}>Also save metrics</Button>
      </div>
      <p className="mt-2 text-[13px] text-pencil-gray">
        Change this any time in Profile. <Link to="/privacy" className="font-bold text-link underline">Privacy policy</Link>
      </p>
    </section>
  )
}

/** Settings row to change the storage choice later. */
export function StorageChoiceToggle() {
  const [choice, setChoice] = useState(() => getStorageChoice())
  useEffect(() => onStorageChoiceChange(() => setChoice(getStorageChoice())), [])
  const on = choice?.metrics === true
  return (
    <div className="flex items-start gap-3 p-4">
      <input id="metrics-consent" type="checkbox" checked={on} onChange={(e) => setStorageChoice(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-teal" />
      <label htmlFor="metrics-consent" className="flex-1 cursor-pointer text-[14px] text-charcoal">
        Save speed measurements on this device
        <span className="mt-0.5 block text-[13px] text-pencil-gray">Optional. Used only by the evaluation-metrics screen and never sent anywhere. Turning it off deletes them.</span>
      </label>
    </div>
  )
}
