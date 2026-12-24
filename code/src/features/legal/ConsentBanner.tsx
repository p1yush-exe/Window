import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui'
import { getStorageChoice, onStorageChoiceChange, setStorageChoice } from '@/lib/consent'

/**
 * First-visit storage notice. Window sets no cookies and runs no trackers, so there is
 * nothing to "accept" for the app to work; the only choice is the optional on-device
 * metrics. Both buttons are equal weight so neither choice is nudged.
 */
export function ConsentBanner() {
  const [open, setOpen] = useState(() => getStorageChoice() === null)
  useEffect(() => onStorageChoiceChange(() => setOpen(getStorageChoice() === null)), [])
  if (!open) return null

  return (
    <section
      aria-labelledby="consent-title"
      className="rounded-xl border border-hairline bg-white p-3.5"
    >
      <h2 id="consent-title" className="text-[16px] leading-tight">Storage on this device</h2>
      <p className="mt-1 text-[14px] leading-snug text-pencil-gray">
        Window saves your session and preferences. Optional speed metrics stay on this device and are off by default. <Link to="/privacy" className="font-bold text-link underline">Privacy policy</Link>
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button variant="secondary" size="sm" className="min-h-11 px-1!" onClick={() => setStorageChoice(false)}>Essentials only</Button>
        <Button variant="secondary" size="sm" className="min-h-11 px-1!" onClick={() => setStorageChoice(true)}>Add metrics</Button>
      </div>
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
