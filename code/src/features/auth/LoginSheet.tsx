import { useId, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useNavigate } from 'react-router'
import { Button, ErrorBanner, Input } from '@/components/ui'
import { AgeConsent, ageConsentError, emptyAgeConsent } from '@/components/AgeConsent'
import { GoogleButton } from '@/components/GoogleButton'
import { useDialog } from '@/components/useDialog'
import { friendlyAuthError, useAuth } from './AuthProvider'

interface Props {
  open: boolean
  onClose: () => void
  onDone: () => void
  title?: string
  body?: string
  /** What happens after signing in, for the button labels, e.g. "like". */
  then?: string
}

/** Bottom-sheet login / sign-up for shoppers. Creates a buyer profile on sign-up. */
export function LoginSheet({ open, onClose, onDone, title = 'Log in to like this', body = 'Liking a product opens a chat with the seller, so we need to know who you are.', then }: Props) {
  const { signIn, signUp } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'login' | 'signup'>('signup')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [age, setAge] = useState(emptyAgeConsent)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const ref = useDialog<HTMLDivElement>(open, onClose)
  const titleId = useId()
  const suffix = then ? ` & ${then}` : ''

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const ageError = tab === 'signup' ? ageConsentError(age, email) : null
    if (ageError) {
      setError(ageError)
      return
    }
    setBusy(true)
    setError(null)
    try {
      if (tab === 'signup') await signUp(email.trim(), password, 'buyer', name.trim(), { ageGroup: age.age === 'teen' ? 'teen' : 'adult', guardianEmail: age.guardianEmail })
      else await signIn(email.trim(), password)
      onDone()
    } catch (err) {
      setError(friendlyAuthError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 bg-night-ink/50" onClick={onClose} aria-hidden="true" />
          <motion.div
            ref={ref}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 300 }}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto max-h-[92dvh] max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 pb-[calc(1.25rem+var(--safe-bottom))] md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:rounded-3xl"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded bg-surface-2 md:hidden" aria-hidden="true" />
            <h2 id={titleId} className="text-xl font-normal">{title}</h2>
            <p className="mt-1 text-sm text-pencil-gray">{body}</p>

            <div className="mt-4 flex rounded-xl bg-canvas p-1 text-sm font-semibold" role="tablist" aria-label="Account">
              {(['signup', 'login'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => {
                    setTab(t)
                    setError(null)
                  }}
                  className={`min-h-11 flex-1 rounded-lg py-2 ${tab === t ? 'border-2 border-line bg-white text-charcoal' : 'text-pencil-gray'}`}
                >
                  {t === 'signup' ? 'New here' : 'I have an account'}
                </button>
              ))}
            </div>

            {tab === 'signup' && <AgeConsent value={age} onChange={setAge} className="mt-4" />}

            <div className="mt-4">
              <GoogleButton
                role="buyer"
                signup={tab === 'signup' && !ageConsentError(age) ? { ageGroup: age.age === 'teen' ? 'teen' : 'adult', guardianEmail: age.guardianEmail } : null}
                disabled={tab === 'signup' && age.age === 'child'}
                onDone={(r) => {
                  if (r.existingRole === 'vendor') setError('That Google account is a seller account. Sellers use the seller side of the app.')
                  else if (r.needsProfile) {
                    onClose()
                    navigate('/onboarding')
                  } else onDone()
                }}
              />
            </div>
            <div className="my-3 flex items-center gap-3 font-mono text-[11px] text-pencil-gray uppercase" aria-hidden="true"><span className="h-px flex-1 bg-faded-gray" />or email<span className="h-px flex-1 bg-faded-gray" /></div>
            <form onSubmit={onSubmit} className="space-y-3">
              {tab === 'signup' && <Input label="Your name" name="name" autoComplete="name" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} />}
              <Input label="Email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              <Input label="Password" name="password" type="password" autoComplete={tab === 'signup' ? 'new-password' : 'current-password'} minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} hint={tab === 'signup' ? 'At least 6 characters' : undefined} />
              <ErrorBanner message={error} />
              <Button type="submit" className="w-full" loading={busy}>
                {tab === 'signup' ? `Create account${suffix}` : `Log in${suffix}`}
              </Button>
              <button type="button" onClick={onClose} className="min-h-11 w-full text-center text-sm font-bold text-pencil-gray">
                Not now, keep browsing
              </button>
            </form>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
