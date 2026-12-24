import { useId } from 'react'
import { Link } from 'react-router'
import { Checkbox, Input, cx, fieldClass } from './ui'
import { ChevronDown, ChevronUp } from './icons'
import { MIN_AGE, type AgeGroup } from '@/lib/types'
import { isValidEmail } from '@/lib/email'

export interface AgeConsentValue {
  /** What the person typed. Only the derived group (`age`) is ever saved, never the number. */
  years: string
  age: AgeGroup | 'child' | null
  guardianEmail: string
  agree: boolean
}

export const emptyAgeConsent = (): AgeConsentValue => ({ years: '', age: null, guardianEmail: '', agree: false })

const MAX_YEARS = 120

/** Age group for a typed age: under 13 → child, 13–17 → teen, 18+ → adult. */
export function ageGroupOf(years: string): AgeConsentValue['age'] {
  const n = Number(years)
  if (years === '' || !Number.isInteger(n) || n < 1 || n > MAX_YEARS) return null
  return n < MIN_AGE ? 'child' : n < 18 ? 'teen' : 'adult'
}

/** Error message to show, or null when the person may create an account. */
export function ageConsentError(v: AgeConsentValue, ownEmail?: string): string | null {
  if (!v.age) return v.years ? `Enter an age between 1 and ${MAX_YEARS}.` : 'Enter your age.'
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
  const inputId = useId()
  const hintId = `${inputId}-hint`
  const set = (p: Partial<AgeConsentValue>) => onChange({ ...value, ...p })
  const setYears = (years: string) => set({ years, age: ageGroupOf(years) })
  const current = Number(value.years) || 0
  // Empty field: the first step lands on 18 (the most common answer) rather than 1.
  const step = (by: 1 | -1) => setYears(String(Math.min(MAX_YEARS, Math.max(1, value.years === '' ? 18 : current + by))))

  return (
    <div className={cx('space-y-3', className)}>
      <div>
        <label htmlFor={inputId} className="label mb-1.5 block">
          How old are you? <span aria-hidden="true">*</span>
        </label>
        <div className="flex items-stretch gap-2">
          <input
            id={inputId}
            type="number"
            inputMode="numeric"
            pattern="[0-9]*"
            min={1}
            max={MAX_YEARS}
            step={1}
            required
            autoComplete="off"
            placeholder="Age in years"
            aria-describedby={hintId}
            value={value.years}
            onChange={(e) => setYears(e.target.value.replace(/\D/g, '').slice(0, 3))}
            onKeyDown={(e) => {
              // Same keys everywhere (some browsers skip arrows on number fields, or scroll the page).
              if (e.key === 'ArrowUp') {
                e.preventDefault()
                step(1)
              } else if (e.key === 'ArrowDown') {
                e.preventDefault()
                step(-1)
              }
            }}
            onWheel={(e) => e.currentTarget.blur()}
            className={cx(fieldClass, 'no-spinner w-28 text-center text-[18px] font-bold')}
          />
          <div className="flex gap-2" role="group" aria-label="Change age">
            <button
              type="button"
              onClick={() => step(1)}
              disabled={current >= MAX_YEARS}
              aria-controls={inputId}
              aria-label="Increase age by 1"
              className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-line bg-white text-charcoal hover:border-link active:translate-y-px disabled:opacity-40"
            >
              <ChevronUp size={22} strokeWidth={2.5} absoluteStrokeWidth aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => step(-1)}
              disabled={value.years !== '' && current <= 1}
              aria-controls={inputId}
              aria-label="Decrease age by 1"
              className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-line bg-white text-charcoal hover:border-link active:translate-y-px disabled:opacity-40"
            >
              <ChevronDown size={22} strokeWidth={2.5} absoluteStrokeWidth aria-hidden="true" />
            </button>
          </div>
        </div>
        <p id={hintId} aria-live="polite" className="mt-1 text-[13px] leading-snug text-pencil-gray">
          {value.age === 'teen' ? 'A parent or guardian will need to confirm your account.' : value.age === 'child' ? '' : 'Type it or use the arrows. We only keep whether you are under 18, not your age.'}
        </p>
      </div>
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
          hint="We'll email them to confirm. After confirmation you can like and chat. Purchases and selling are for adults."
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
