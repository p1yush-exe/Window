import { useState } from 'react'
import { Button } from '@/components/ui'
import { resendGuardianEmail } from '@/lib/db'
import { fullAccess, type UserProfile } from '@/lib/types'

/** Shown to 13–17 year olds until their parent or guardian confirms the account. */
export function GuardianBanner({ profile }: { profile: UserProfile | null }) {
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  if (!profile || fullAccess(profile)) return null
  if (!profile.ageGroup || !profile.guardianStatus) return <p role="status" className="p-3 text-sm">Your age details need review. Contact Help &amp; support to restore access.</p>
  const declined = profile.guardianStatus === 'declined'

  async function resend() {
    setBusy(true)
    setMsg(null)
    try {
      await resendGuardianEmail()
      setMsg('Sent again.')
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Could not send.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="guardian-h" className="mx-4 mb-3 rounded-xl border-2 border-super bg-white p-3">
      <h2 id="guardian-h" className="text-[16px] leading-tight text-charcoal">
        {declined ? 'Your parent or guardian said no' : 'Waiting for your parent or guardian'}
      </h2>
      <p className="mt-1 text-[14px] text-charcoal">
        {declined
          ? 'You can keep browsing, but this account will be deleted.'
          : `We emailed ${profile.guardianEmail ?? 'them'}. Once they confirm, you can like products and chat. Only adults can sell or make purchases. Until then you can browse.`}
      </p>
      {!declined && (
        <div className="mt-2 flex items-center gap-3">
          <Button size="sm" variant="secondary" loading={busy} onClick={() => void resend()}>Send the email again</Button>
          <p role="status" className="text-[13px] text-pencil-gray">{msg ?? ''}</p>
        </div>
      )}
    </section>
  )
}
