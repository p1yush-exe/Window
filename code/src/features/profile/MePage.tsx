import { useState, type FormEvent } from 'react'
import { AnimatePresence } from 'motion/react'
import { Link } from 'react-router'
import { Avatar, Button, ErrorBanner, Input, PageHeader } from '@/components/ui'
import { Bell, Heart, HeartPlus, ICON, LifeBuoy, LogOut, MapPin, Shield, Store } from '@/components/icons'
import { StorageChoiceToggle } from '@/features/legal/ConsentBanner'
import { LegalLinks } from '@/features/legal/LegalPage'
import { useAuth, useSession } from '@/features/auth/AuthProvider'
import { BuySwipesSheet, Price } from '@/features/economy/BuySwipesSheet'
import { updateProfile } from '@/lib/db'
import { isApp } from '@/lib/platform'
import { SUPER_BUNDLES, SWIPE_BUNDLES } from '@/lib/types'

export function MePage() {
  const { user, profile } = useSession()
  const { signOut } = useAuth()
  const [name, setName] = useState(profile.displayName)
  const [username, setUsername] = useState(profile.username ?? '')
  const email = user.email ?? profile.email ?? ''
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [buyOpen, setBuyOpen] = useState<'swipes' | 'superSwipes' | null>(null)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await updateProfile(profile.uid, { displayName: name.trim(), username: username.trim().toLowerCase() })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="px-4 pt-4 pb-6">
      <PageHeader eyebrow="Profile" title={profile.displayName} subtitle={`@${profile.username ?? 'user'}`} right={<Avatar name={profile.displayName} url={profile.avatarUrl} size={48} />} />

      <section className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => setBuyOpen('swipes')} className="border-2 border-faded-gray bg-white p-3 text-left" >
          <p className="flex items-center gap-1.5 font-mono text-[11px] text-pencil-gray uppercase"><Heart {...ICON} size={14} aria-hidden="true" /> Swipes</p>
          <p className="mt-1 text-[29px] leading-none">{profile.swipes}</p>
          <p className="mt-1 font-mono text-[11px] text-link uppercase">Buy more</p>
        </button>
        <button type="button" onClick={() => setBuyOpen('superSwipes')} className="border-2 border-faded-gray bg-white p-3 text-left" >
          <p className="flex items-center gap-1.5 font-mono text-[11px] text-pencil-gray uppercase"><HeartPlus {...ICON} size={14} className="text-super" /> Super</p>
          <p className="mt-1 text-[29px] leading-none">{profile.superSwipes}</p>
          <p className="mt-1 font-mono text-[11px] text-link uppercase">Buy more</p>
        </button>
      </section>
      <p className="mt-2 font-mono text-[11px] text-pencil-gray uppercase">5 free swipes a day{isApp() ? ' · app bonus applied' : ' · get the app for 2 free super swipes'}</p>

      <section className="mt-5 border-2 border-faded-gray p-4 bg-white">
        <p className="label mb-3">Bundles</p>
        <ul className="space-y-1.5 font-mono text-[12px]">
          {SWIPE_BUNDLES.map((b) => <li key={`s${b.qty}`} className="flex justify-between"><span>{b.qty} swipes</span><Price bundle={b} unit="swipe" /></li>)}
          {SUPER_BUNDLES.map((b) => <li key={`p${b.qty}`} className="flex justify-between"><span>{b.qty} super swipes</span><Price bundle={b} unit="super swipe" /></li>)}
        </ul>
      </section>

      <form onSubmit={onSubmit} className="mt-5 space-y-3 border-2 border-faded-gray p-4 bg-white">
        <p className="label">Details</p>
        <Input label="Name" name="displayName" autoComplete="name" required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} hint="Sellers see this name." />
        <Input label="Username" name="username" autoComplete="username" maxLength={20} value={username} onChange={(e) => setUsername(e.target.value)} />
        {email && <p className="text-[14px] text-pencil-gray">Signed in as <span className="font-bold text-charcoal">{email}</span></p>}
        <ErrorBanner message={error} />
        <Button type="submit" loading={busy} variant="secondary">{saved ? 'Saved' : 'Save details'}</Button>
        <p role="status" className="sr-only">{saved ? 'Details saved' : ''}</p>
      </form>

      <div className="mt-5 divide-y divide-faded-gray border-2 border-faded-gray">
        <Link to="/shopper/setup" className="flex items-center gap-3 p-4 text-[14px] text-charcoal">
          <MapPin {...ICON} /> <span className="flex-1">Area &amp; interests</span>
          <span className="font-mono text-[11px] text-pencil-gray uppercase">{profile.location?.area ?? profile.location?.address?.split(',')[0] ?? 'not set'}</span>
        </Link>
        <Link to="/me/alerts" className="flex items-center gap-3 p-4 text-[14px] text-charcoal"><Bell {...ICON} /> <span className="flex-1">Alerts</span></Link>
        <Link to={profile.hasShop ? '/vendor/home' : '/vendor'} className="flex items-center gap-3 p-4 text-[14px] text-charcoal"><Store {...ICON} /> <span className="flex-1">{profile.hasShop ? 'Switch to seller' : 'Open a shop'}</span></Link>
        <Link to="/support" className="flex items-center gap-3 p-4 text-[14px] text-charcoal"><LifeBuoy {...ICON} aria-hidden="true" /> <span className="flex-1">Help &amp; support</span></Link>
        <Link to="/me/metrics" className="flex items-center gap-3 p-4 text-[14px] text-pencil-gray"><span className="flex-1">Evaluation metrics</span></Link>
        <button type="button" onClick={() => void signOut()} className="flex w-full items-center gap-3 p-4 text-left text-[14px] text-charcoal"><LogOut {...ICON} /> Log out</button>
      </div>
      <section aria-labelledby="privacy-h" className="mt-5 divide-y divide-faded-gray border-2 border-faded-gray bg-white">
        <h2 id="privacy-h" className="flex items-center gap-2 p-4 text-[18px]"><Shield {...ICON} aria-hidden="true" /> Privacy &amp; data</h2>
        <StorageChoiceToggle />
        <Link to="/support?category=data_request" className="flex items-center gap-3 p-4 text-[14px] text-charcoal"><span className="flex-1">Get a copy of my data or correct it</span></Link>
        <Link to="/support?category=account_deletion" className="flex items-center gap-3 p-4 text-[14px] text-nope-deep"><span className="flex-1">Delete my account<span className="mt-0.5 block text-[13px] text-pencil-gray">The Window team confirms it's really you first, then erases your data.</span></span></Link>
      </section>
      <LegalLinks className="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[13px] font-bold text-pencil-gray" />
      <p className="mt-3 text-center text-[12px] font-bold text-pencil-gray uppercase">Window v{__APP_VERSION__} · {isApp() ? 'Android' : 'Web'}</p>

      <AnimatePresence>{buyOpen && <BuySwipesSheet kind={buyOpen} onClose={() => setBuyOpen(null)} />}</AnimatePresence>
    </div>
  )
}
