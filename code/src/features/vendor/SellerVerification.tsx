import { useState } from 'react'
import { sendEmailVerification } from 'firebase/auth'
import { auth } from '@/lib/firebase'
import { env } from '@/lib/env'
import { requestSellerCode, verifySeller } from '@/lib/db'
import { Button, ErrorBanner, Input } from '@/components/ui'

export function SellerVerification({ ownerName, onVerified }: { ownerName: string; onVerified: () => void }) {
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState<string | null>(null)
  const user = auth.currentUser
  async function run(action: 'email' | 'sms' | 'verify') {
    if (!user || busy) return
    setError(null)
    setMessage('')
    setBusy(true)
    try {
      await user.reload()
      if (action === 'email') {
        if (!user.emailVerified) await sendEmailVerification(user)
        setMessage(user.emailVerified ? 'Email verified. Request your SMS.' : 'Open the link in your inbox, then request your SMS here.')
      } else if (action === 'sms') {
        await requestSellerCode(phone)
        setSent(true)
        setCode('')
        setMessage(env.useEmulator ? 'Local emulator code: 123456' : 'Check your phone. The code expires in 10 minutes.')
      } else {
        await verifySeller(phone, code, ownerName)
        onVerified()
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Verification failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="space-y-3 rounded-xl border border-line bg-white p-4">
      <h2 className="text-lg">Verify seller contacts</h2>
      <p className="break-words text-sm">{user?.email}</p>
      {!env.useEmulator && !user?.emailVerified && (
        <Button type="button" disabled={busy} variant="secondary" onClick={() => void run('email')}>Send email link</Button>
      )}
      <Input type="tel" autoComplete="tel" label="Indian mobile number" value={phone} disabled={busy}
        onChange={(e) => { setPhone(e.target.value); setSent(false); setCode(''); setMessage('') }} />
      <p className="text-sm text-pencil-gray">We send your number to Twilio to verify it by SMS. Use your business number.</p>
      <Button type="button" disabled={busy} variant="secondary" onClick={() => void run('sms')}>{sent ? 'Resend SMS' : 'Send SMS'}</Button>
      {sent && <Input label="SMS code" inputMode="numeric" autoComplete="one-time-code" value={code} maxLength={10}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />}
      <p role="status" className="text-sm">{message}</p>
      <ErrorBanner message={error} />
      {sent && <Button type="button" loading={busy} onClick={() => void run('verify')}>Verify phone</Button>}
    </section>
  )
}
