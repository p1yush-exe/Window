import { forwardRef, useId, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type KeyboardEvent, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Star } from 'lucide-react'
import { Link, type LinkProps } from 'react-router'
import { initials } from '@/lib/format'

export function cx(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(' ')
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'like' | 'nope'
const variants: Record<Variant, string> = {
  primary: 'bg-teal text-white border-2 border-teal hover:bg-teal-deep hover:border-teal-deep',
  secondary: 'bg-white text-link border-2 border-line hover:border-link',
  ghost: 'bg-transparent text-charcoal hover:bg-canvas border-2 border-transparent',
  danger: 'bg-white text-nope border-2 border-line hover:border-nope',
  like: 'bg-teal text-white border-2 border-teal',
  nope: 'bg-white text-nope border-2 border-line hover:border-nope',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: 'sm' | 'md' | 'lg' | 'icon'
  loading?: boolean
}

const sizes = { sm: 'h-10 px-3.5 text-[13px]', md: 'h-12 px-4 text-[15px]', lg: 'h-14 px-5 text-[16px]', icon: 'h-14 w-14 text-xl' }
const buttonBase = 'inline-flex items-center justify-center gap-2 rounded-xl font-bold tracking-[0.053em] uppercase transition-colors select-none active:translate-y-px'

export function buttonClass(variant: Variant = 'primary', size: NonNullable<ButtonProps['size']> = 'md', className?: string) {
  return cx(buttonBase, sizes[size], variants[variant], className)
}

/** A link that looks like a button: one focus stop, correct semantics (navigation). */
export function LinkButton({ variant = 'primary', size = 'md', className, ...rest }: LinkProps & { variant?: Variant; size?: ButtonProps['size'] }) {
  return <Link className={buttonClass(variant, size, className)} {...rest} />
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, ...rest }, ref) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx(buttonBase, 'disabled:cursor-not-allowed disabled:opacity-50', sizes[size], variants[variant], className)}
      {...rest}
    >
      {loading ? (
        <>
          <Spinner className="h-4 w-4" />
          <span className="sr-only">Working…</span>
        </>
      ) : (
        children
      )}
    </button>
  )
})

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cx('animate-spin', className ?? 'h-6 w-6')} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
      <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
    </svg>
  )
}

export function FullPageSpinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="flex h-full min-h-[60vh] items-center justify-center text-teal">
      <Spinner className="h-8 w-8" />
      <span className="sr-only">{label}…</span>
    </div>
  )
}

/** Control border (#7d7979) clears 3:1 against white, so fields are findable without colour vision. */
export const fieldClass = 'h-12 w-full rounded-xl border-2 border-line bg-white px-4 text-[16px] font-medium text-charcoal outline-none placeholder:text-placeholder focus:border-link disabled:bg-canvas disabled:opacity-70'
const field = fieldClass

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string }>(function Input({ label, hint, className, id, ...rest }, ref) {
  const auto = useId()
  const inputId = id ?? (rest.name ? `${rest.name}-${auto}` : auto)
  const hintId = hint ? `${inputId}-hint` : undefined
  return (
    <div className="block">
      {label && (
        <label htmlFor={inputId} className="label mb-1.5 block">
          {label}
          {rest.required && <span aria-hidden="true"> *</span>}
        </label>
      )}
      <input ref={ref} id={inputId} aria-describedby={cx(hintId, rest['aria-describedby']) || undefined} className={cx(field, className)} {...rest} />
      {hint && <span id={hintId} className="mt-1 block text-[13px] font-medium text-pencil-gray">{hint}</span>}
    </div>
  )
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; hint?: string }>(function Textarea({ label, hint, className, id, ...rest }, ref) {
  const auto = useId()
  const inputId = id ?? (rest.name ? `${rest.name}-${auto}` : auto)
  const hintId = hint ? `${inputId}-hint` : undefined
  return (
    <div className="block">
      {label && (
        <label htmlFor={inputId} className="label mb-1.5 block">
          {label}
          {rest.required && <span aria-hidden="true"> *</span>}
        </label>
      )}
      <textarea ref={ref} id={inputId} aria-describedby={hintId} className={cx(field, 'h-auto py-3', className)} {...rest} />
      {hint && <span id={hintId} className="mt-1 block text-[13px] font-medium text-pencil-gray">{hint}</span>}
    </div>
  )
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { label?: string }>(function Select({ label, className, id, children, ...rest }, ref) {
  const auto = useId()
  const inputId = id ?? (rest.name ? `${rest.name}-${auto}` : auto)
  return (
    <div className="block">
      {label && <label htmlFor={inputId} className="label mb-1.5 block">{label}</label>}
      <select ref={ref} id={inputId} className={cx(field, 'font-bold', className)} {...rest}>
        {children}
      </select>
    </div>
  )
})

/** A real checkbox with a large hit area; used for consent and settings. */
export function Checkbox({ checked, onChange, children, id, required, className }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; id?: string; required?: boolean; className?: string }) {
  const auto = useId()
  const boxId = id ?? auto
  return (
    <div className={cx('flex items-start gap-3', className)}>
      <input id={boxId} type="checkbox" checked={checked} required={required} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-teal" />
      <label htmlFor={boxId} className="cursor-pointer text-[14px] leading-snug text-charcoal">{children}</label>
    </div>
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('rounded-xl border-2 border-faded-gray bg-white', className)}>{children}</div>
}

export function Badge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'green' | 'amber' | 'red' | 'brand' | 'accent' | 'outline'; className?: string }) {
  const tones: Record<string, string> = {
    neutral: 'border-2 border-faded-gray text-pencil-gray',
    outline: 'border-2 border-faded-gray text-pencil-gray',
    green: 'bg-teal text-white',
    accent: 'bg-teal text-white',
    brand: 'bg-teal text-white',
    amber: 'border-2 border-super text-super',
    red: 'border-2 border-faded-gray text-pencil-gray line-through',
  }
  return <span className={cx('inline-flex items-center rounded-lg px-2 py-0.5 text-[12px] font-bold tracking-[0.053em] uppercase', tones[tone], className)}>{children}</span>
}

export function AvailabilityBadge({ value }: { value: 'in_stock' | 'low' | 'out_of_stock' }) {
  if (value === 'in_stock') return <Badge tone="accent">In stock</Badge>
  if (value === 'low') return <Badge tone="amber">Few left</Badge>
  return <Badge tone="red">Out of stock</Badge>
}

export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false)
  const style = { width: size, height: size, fontSize: Math.max(11, size / 2.6) }
  if (url && !broken) return <img src={url} alt={name} style={style} onError={() => setBroken(true)} className="shrink-0 rounded-full border-2 border-faded-gray bg-canvas object-cover" />
  return (
    <div style={style} role="img" aria-label={name} className="flex shrink-0 items-center justify-center rounded-full border-2 border-faded-gray bg-teal-tint font-bold text-charcoal">
      <span aria-hidden="true">{initials(name) || '?'}</span>
    </div>
  )
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-4 py-14 text-center">
      {icon && <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-teal-tint text-teal" aria-hidden="true">{icon}</div>}
      <h2 className="text-[26px] leading-tight text-charcoal">{title}</h2>
      {body && <p className="mt-2 max-w-sm text-[16px] leading-snug text-pencil-gray">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorBanner({ message }: { message: string | null }) {
  if (!message) return null
  return <div role="alert" className="rounded-xl border-2 border-nope bg-nope/10 px-3 py-2 text-[14px] font-bold text-nope-deep">{message}</div>
}

/** Polite live region for confirmations ("Saved", "Matched with …"). */
export function Notice({ message, className }: { message: string | null; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cx(message ? 'mb-3 rounded-xl border-2 border-teal bg-white px-3 py-2 font-mono text-[12px] text-charcoal' : 'sr-only', className)}>
      {message ?? ''}
    </div>
  )
}

export function Stars({ value, onChange, size = 'md', label }: { value: number; onChange?: (v: number) => void; size?: 'sm' | 'md' | 'lg'; label?: string }) {
  const px = { sm: 14, md: 20, lg: 30 }[size]
  const rounded = Math.round(value)
  const icon = (n: number) => <Star size={px} strokeWidth={2} absoluteStrokeWidth fill={n <= rounded ? 'currentColor' : 'none'} aria-hidden="true" />
  const tone = (n: number) => (n <= rounded ? 'text-super' : 'text-line')

  if (!onChange) {
    return (
      <span className="inline-flex gap-0.5" role="img" aria-label={`Rated ${value} out of 5`}>
        {[1, 2, 3, 4, 5].map((n) => <span key={n} className={cx('leading-none', tone(n))}>{icon(n)}</span>)}
      </span>
    )
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if (!onChange) return
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      onChange(Math.min(5, rounded + 1))
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      onChange(Math.max(1, rounded - 1))
    }
  }

  return (
    <div className="inline-flex gap-1" role="radiogroup" aria-label={label ?? 'Rating'} onKeyDown={onKey}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={n === rounded}
          tabIndex={n === (rounded || 1) ? 0 : -1}
          onClick={() => onChange(n)}
          className={cx('min-h-6 min-w-6 cursor-pointer rounded leading-none', tone(n))}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
        >
          {icon(n)}
        </button>
      ))}
    </div>
  )
}

export function PageHeader({ title, subtitle, right, eyebrow }: { title: string; subtitle?: string; right?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && <p className="label mb-1">{eyebrow}</p>}
        <h1 className="text-[32px] leading-[1.1] text-teal md:text-[40px]">{title}</h1>
        {subtitle && <p className="mt-1 text-[14px] font-bold text-pencil-gray">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}

/** ASCII shop window: drawn in text so nothing is fetched from a third party. */
const WINDOW_ART = [
  '+-----------+',
  '|     |     |',
  '|     |     |',
  '|-----+-----|',
  '|     |     |',
  '|     |     |',
  '+-----------+',
].join('\n')

/**
 * Text-based stand-in for a missing or broken photo. Announced as an image with the
 * item's name; the ASCII drawing itself is hidden from screen readers.
 */
export function ImageFiller({ label, className, note = 'No photo' }: { label: string; className?: string; note?: string }) {
  return (
    <div role="img" aria-label={`${label} (${note.toLowerCase()})`} className={cx('img-filler @container select-none', className)}>
      <pre aria-hidden="true" className="@max-[110px]:hidden">{WINDOW_ART}</pre>
      <p aria-hidden="true" className="@max-[110px]:text-[10px]">{label.slice(0, 60) || 'Product'}</p>
      <span aria-hidden="true" className="font-mono text-[10px] tracking-[0.053em] text-pencil-gray uppercase @max-[110px]:hidden">{note}</span>
    </div>
  )
}

/** Product photo with a shimmer while it loads and a text filler when it is missing or fails. */
export function ProductImage({ src, alt, className }: { src: string | null | undefined; alt: string; className?: string }) {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [lastSrc, setLastSrc] = useState(src)
  if (src !== lastSrc) {
    setLastSrc(src)
    setState('loading')
  }
  if (!src || state === 'error') return <ImageFiller label={alt} className={className} note={src ? 'Photo unavailable' : 'No photo'} />
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={cx('object-cover select-none', state === 'loading' && 'skeleton', className)}
      onLoad={() => setState('ready')}
      onError={() => setState('error')}
    />
  )
}

export function Meta({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx('text-[13px] font-bold tracking-[0.053em] text-pencil-gray uppercase', className)}>{children}</span>
}
