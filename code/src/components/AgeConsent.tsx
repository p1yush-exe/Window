import { useId } from 'react'
import { Link } from 'react-router'
import { Checkbox, Input, cx } from './ui'
import { MIN_AGE, type AgeGroup } from '@/lib/types'
import { isValidEmail } from '@/lib/otp'

export interface AgeConsentValue {
  age: AgeGroup | 'child' | null
  guardianEmail: string
  agree: boolean
}

export const emptyAgeConsent = (): AgeConsentValue => ({ age: null, guardianEmail: '', agree: false })

/** Error message to show, or null when the person may create an account. */
export function ageConsentError(v: AgeConsentValue, ownEmail?: string): string | null {
  if (!v.age) return 'Tell us your age group.'
  if (v.age === 'child') return `You need to be at least ${MIN_AGE} to have a Window account. You can still browse without one.`
  if (v.age === 'teen') {
    if (!isValidEmail(v.guardianEmail.trim())) return "Enter your parent or guardian's email address."
    if (ownEmail && v.guardianEmail.trim().toLowerCase() === ownEmail.trim().toLowerCase()) return "Your parent or guardian's email must be different from yours."
  }
  if (!v.agree) return 'Tick the box to agree to the Terms and Privacy policy.'
  return null
}

/**
 * Age group, parent/guardian email for 13–17 year olds, and agreement to the terms.
 * Window is for everyone 13 and over; teens get full access once a parent or guardian
 * confirms by email (DPDP Act s.9, and COPPA/GDPR-style parental consent elsewhere).
 */
export function AgeConsent({ value, onChange, className }: { value: AgeConsentValue; onChange: (v: AgeConsentValue) => void; className?: string }) {
  const name = useId()
  const set = (p: Partial<AgeConsentValue>) => onChange({ ...value, ...p })
  const options: Array<{ v: AgeConsentValue['age']; label: string }> = [
    { v: 'adult', label: '18 or older' },
    { v: 'teen', label: '13 to 17' },
    { v: 'child', label: `Under ${MIN_AGE}` },
  ]
  return (
    <div className={cx('space-y-3', className)}>
      <fieldset>
        <legend className="label mb-1.5">How old are you? *</legend>
        <div className="flex flex-wrap gap-2">
          {options.map((o) => (
            <label key={o.v} className={cx('flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-2 px-3 text-[14px] font-bold', value.age === o.v ? 'border-teal bg-teal-tint text-charcoal' : 'border-line bg-white text-charcoal')}>
              <input type="radio" name={name} value={o.v ?? ''} checked={value.age === o.v} onChange={() => set({ age: o.v })} className="h-4 w-4 accent-teal" />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
      {value.age === 'child' && (
        <p role="alert" className="rounded-xl border-2 border-super bg-white p-3 text-[14px] text-charcoal">
          You need to be at least {MIN_AGE} to have a Window account. You can still look around without one.
        </p>
      )}
      {value.age === 'teen' && (
        <Input
          label="Parent or guardian's email"
          name="guardianEmail"
          type="email"
          autoComplete="off"
          required
          value={value.guardianEmail}
          onChange={(e) => set({ guardianEmail: e.target.value })}
          hint="We'll email them to confirm. Until they do, you can browse but not like, chat, buy or sell."
        />
      )}
      {value.age !== 'child' && (
        <Checkbox checked={value.agree} onChange={(agree) => set({ agree })} required>
          I agree to the <Link to="/terms" className="font-bold text-link underline">Terms</Link> and have read the{' '}
          <Link to="/privacy" className="font-bold text-link underline">Privacy policy</Link>.
        </Checkbox>
      )}
    </div>
  )
}
