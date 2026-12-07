import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Avatar, Button, ErrorBanner, Input, PageHeader } from '@/components/ui'
import { FormSkeleton } from '@/components/Skeleton'
import { StorageChoiceToggle } from '@/features/legal/ConsentBanner'
import { LegalLinks } from '@/features/legal/LegalPage'
import { ArrowLeftRight, Bell, ICON, LifeBuoy, LogOut, Plus, Shield, Store, Ticket } from '@/components/icons'
import { useAuth, useSession } from '@/features/auth/AuthProvider'
import { updateProfile, updateVendor, uploadsLeft } from '@/lib/db'
import { setMode } from '@/lib/mode'
import { useOwnerShops, useVendor } from './useVendor'

/** Bottom-right profile: owner details, shops under the owner, support and privacy. */
export function VendorMePage() {
  const { profile } = useSession()
  const { signOut } = useAuth()
  const vendor = useVendor(profile.uid)
  const { shops } = useOwnerShops(profile.uid)
  const [form, setForm] = useState<{ ownerName: string; ownerEmail: string; ownerPhone: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (vendor === undefined || shops === null) return <FormSkeleton label="your seller profile" />
  if (!vendor) return <ErrorBanner message="Seller profile missing." />
  const f = form ?? { ownerName: vendor.ownerName, ownerEmail: vendor.ownerEmail, ownerPhone: vendor.ownerPhone }
  const hadPaymentIds = Boolean(vendor.paymentIds?.upi || vendor.paymentIds?.bank)
  const set = (k: keyof typeof f, v: string) => setForm({ ...f, [k]: v })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await updateVendor(profile.uid, {
        ownerName: f.ownerName.trim(),
        ownerEmail: f.ownerEmail.trim(),
        ownerPhone: f.ownerPhone.trim(),
        phoneVerified: f.ownerPhone.trim() === vendor!.ownerPhone ? vendor!.phoneVerified : false,
        emailVerified: f.ownerEmail.trim() === vendor!.ownerEmail ? vendor!.emailVerified : false,
        // Window never used UPI or bank details, so they are no longer kept (data minimisation).
        paymentIds: { upi: '', bank: '' },
      })
      await updateProfile(profile.uid, { displayName: f.ownerName.trim() })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="px-4 pb-6">
      <PageHeader eyebrow="Seller profile" title={vendor.ownerName} subtitle={`${vendor.tokens} tokens · ${uploadsLeft(vendor)} uploads left`} right={<Avatar name={vendor.ownerName} url={profile.avatarUrl} size={48} />} />

      <form onSubmit={submit} className="space-y-3 border-2 border-faded-gray p-4 bg-white">
        <p className="label">Owner details</p>
        <p className="text-[13px] text-pencil-gray">Private: only you and the Window team can see these. Shoppers see your shop, not your contact details.</p>
        <Input label="Name" name="ownerName" autoComplete="name" required value={f.ownerName} onChange={(e) => set('ownerName', e.target.value)} />
        <Input label="Email" name="ownerEmail" type="email" autoComplete="email" required value={f.ownerEmail} onChange={(e) => set('ownerEmail', e.target.value)} hint={vendor.emailVerified ? 'Verified' : 'Not verified'} />
        <Input label="Phone" name="ownerPhone" type="tel" autoComplete="tel" value={f.ownerPhone} onChange={(e) => set('ownerPhone', e.target.value)} hint={vendor.phoneVerified ? 'Verified' : 'Not verified'} />
        {hadPaymentIds && <p className="text-[13px] text-pencil-gray">Window no longer stores UPI or bank details. Saving removes the ones you added earlier; buyers pay you directly.</p>}
        <ErrorBanner message={error} />
        <Button type="submit" variant="secondary" loading={busy}>{saved ? 'Saved' : 'Save owner details'}</Button>
        <p role="status" className="sr-only">{saved ? 'Owner details saved' : ''}</p>
      </form>

      <section className="mt-5 border-2 border-faded-gray bg-white">
        <div className="flex items-center justify-between p-4">
          <p className="label">Shops under your name</p>
          <Link to="/vendor/shop/new" className="flex min-h-10 items-center gap-1 font-mono text-[12px] text-link uppercase"><Plus {...ICON} size={14} aria-hidden="true" /> Add a shop</Link>
        </div>
        <ul className="divide-y divide-faded-gray border-t border-faded-gray">
          {shops.map((s) => (
            <li key={s.id}>
              <Link to={`/vendor/shop/${s.id}`} className="flex items-center gap-3 p-4 text-[14px] text-charcoal">
                <Store {...ICON} /> <span className="flex-1">{s.name}</span>
                <span className="font-mono text-[11px] text-pencil-gray uppercase">{s.location?.area ?? ''}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-5 divide-y divide-faded-gray border-2 border-faded-gray">
        <Link to="/vendor/alerts" className="flex items-center gap-3 p-4 text-[14px] text-charcoal"><Bell {...ICON} /> <span className="flex-1">Alerts (super swipes, likes)</span></Link>
        <Link to="/vendor/shop" className="flex items-center gap-3 p-4 text-[14px] text-charcoal"><Ticket {...ICON} /> <span className="flex-1">Tokens &amp; decorations</span></Link>
        <Link to="/feed" onClick={() => setMode('shopper')} className="flex items-center gap-3 p-4 text-[14px] text-charcoal"><ArrowLeftRight {...ICON} /> <span className="flex-1">Switch to shopping</span></Link>
        <Link to="/support" className="flex items-center gap-3 p-4 text-[14px] text-charcoal"><LifeBuoy {...ICON} aria-hidden="true" /> <span className="flex-1">Help &amp; support</span></Link>
        <button type="button" onClick={() => void signOut()} className="flex w-full items-center gap-3 p-4 text-left text-[14px] text-charcoal"><LogOut {...ICON} /> Log out</button>
      </div>

      <section aria-labelledby="privacy-h" className="mt-5 divide-y divide-faded-gray border-2 border-faded-gray bg-white">
        <h2 id="privacy-h" className="flex items-center gap-2 p-4 text-[18px]"><Shield {...ICON} aria-hidden="true" /> Privacy &amp; data</h2>
        <StorageChoiceToggle />
        <Link to="/support?category=data_request" className="flex items-center gap-3 p-4 text-[14px] text-charcoal"><span className="flex-1">Get a copy of my data or correct it</span></Link>
        <Link to="/support?category=account_deletion" className="flex items-center gap-3 p-4 text-[14px] text-nope-deep"><span className="flex-1">Delete my account<span className="mt-0.5 block text-[13px] text-pencil-gray">The Window team confirms it's really you first, then erases your data.</span></span></Link>
      </section>
      <LegalLinks className="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[13px] font-bold text-pencil-gray" />
    </div>
  )
}
