import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button, ErrorBanner, cx } from '@/components/ui'
import { LocationPicker } from '@/components/LocationPicker'
import { ProgressRail } from '@/components/ProgressRail'
import { LegalLinks } from '@/features/legal/LegalPage'
import { useAuth } from '@/features/auth/AuthProvider'
import { updateProfile } from '@/lib/db'
import { getShopperPrefs, setShopperPrefs } from '@/lib/prefs'
import { coarseLocation } from '@/lib/geo'
import { ConsentBanner } from '@/features/legal/ConsentBanner'
import { MAX_STORE_TAGS, STORE_TAGS, type StoreLocation } from '@/lib/types'

/** Where are you, and what are you into? Guests keep it on the device; accounts also save it. */
export function ShopperSetupPage() {
  const navigate = useNavigate()
  const { profile } = useAuth()
  const initial = getShopperPrefs()
  const [step, setStep] = useState<0 | 1>(initial.location ? 1 : 0)
  const [location, setLocation] = useState<StoreLocation | null>(profile?.location ?? initial.location)
  const [interests, setInterests] = useState<string[]>(profile?.interests ?? initial.interests)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function changeStep(next: 0 | 1) {
    setError(null)
    setStep(next)
    window.scrollTo(0, 0)
  }

  function toggle(tag: string) {
    setInterests((cur) => (cur.includes(tag) ? cur.filter((t) => t !== tag) : cur.length < MAX_STORE_TAGS ? [...cur, tag] : cur))
  }

  async function finish() {
    if (!location) return setError('Pick your area first')
    if (interests.length === 0) return setError('Pick at least one interest')
    setBusy(true)
    const area = coarseLocation(location)
    setShopperPrefs({ location: area, interests })
    try {
      if (profile) await updateProfile(profile.uid, { location: area, interests })
      navigate('/feed', { replace: true })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="setup-page">
      <aside className="setup-art">
        <span className="setup-sign">WINDOW</span>
        <div><h2>Find it<br />around<br />the corner.</h2>
          <Link to="/vendor/download">Sell on Window ↗</Link></div>
      </aside>
    <main className="mx-auto min-h-dvh w-full max-w-lg px-4 pt-[calc(var(--safe-top)+12px)] pb-[calc(var(--safe-bottom)+24px)] sm:px-7">
      <header className="mb-5 flex items-center gap-5">
        <span className="setup-sign">WINDOW</span>
        <ProgressRail value={step + 1} total={2} label="Step" className="flex-1" />
        {initial.location || profile?.location ? (
          <Link to="/feed" className="py-3 text-sm font-bold text-link underline">Cancel</Link>
        ) : !profile && <Link to="/login" className="py-3 text-sm font-bold text-link underline">Log in</Link>}
      </header>

      {step === 0 && (
        <div className="space-y-4">
          <div>
            <h1 className="text-[32px] leading-[1.1] sm:text-[38px]">Shop near you</h1>
            <p className="mt-2 text-[16px] leading-snug text-pencil-gray">We round your location to about 1 km. GPS is optional.</p>
          </div>
          <LocationPicker value={location} onChange={setLocation} searchable compact />
          <ErrorBanner message={error} />
          <Button className="w-full" size="lg" disabled={!location} onClick={() => changeStep(1)}>
            Choose interests
          </Button>
          {!profile && (
            <p className="text-center text-[14px] font-bold text-pencil-gray">
              Selling something? <Link to="/vendor" className="text-link underline">Open a shop</Link>
            </p>
          )}
          <ConsentBanner />
          <LegalLinks />
        </div>
      )}

      {step === 1 && (
        <div className="space-y-5">
          <div>
            <h1 className="text-[32px] leading-[1.1] sm:text-[38px]">What are you into?</h1>
            <p className="mt-2 text-[16px] leading-snug text-pencil-gray">Pick up to {MAX_STORE_TAGS} to personalise your feed.</p>
          </div>
          <p role="status" className="text-sm font-bold text-teal">{interests.length} of {MAX_STORE_TAGS} selected{interests.length === MAX_STORE_TAGS && ' · Deselect one to swap'}</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={`Interests, ${interests.length} of ${MAX_STORE_TAGS} chosen`}>
            {STORE_TAGS.map((t) => {
              const on = interests.includes(t)
              const full = !on && interests.length >= MAX_STORE_TAGS
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggle(t)}
                  disabled={full}
                  aria-pressed={on}
                  className={cx(
                    'min-h-11 rounded-xl px-3 py-2 text-[15px] font-bold capitalize ring-1 transition-colors',
                    on ? 'bg-teal text-white ring-teal' : 'bg-white text-charcoal ring-line enabled:hover:ring-link',
                    full && 'cursor-not-allowed text-pencil-gray ring-hairline',
                  )}
                >
                  {t === 'tshirt' ? 'T-shirt' : t}
                </button>
              )
            })}
          </div>
          <div className="text-[14px] leading-snug text-pencil-gray">
            {!profile && <p>Guest swipes may be saved in Firebase and linked to your account at login.</p>}
            <details className="mt-1">
              <summary className="cursor-pointer py-1 font-bold text-link">How listings are ordered</summary>
              <p>Within your radius, we show new interest matches first, then older matches, then other items. Each group is shuffled for your visit. You can review passed items separately.</p>
            </details>
          </div>
          <ErrorBanner message={error} />
          <div className="flex gap-2">
            <Button type="button" size="lg" variant="secondary" onClick={() => changeStep(0)}>Back</Button>
            <Button className="flex-1" size="lg" disabled={!interests.length} loading={busy} onClick={() => void finish()}>
              Start swiping
            </Button>
          </div>
        </div>
      )}
    </main></div>
  )
}
