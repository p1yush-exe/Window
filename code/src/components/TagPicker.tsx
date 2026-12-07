import { cx } from '@/components/ui'
import { MAX_TAGS, TAGS } from '@/lib/types'

export function TagPicker({ value, onChange, max = MAX_TAGS, label = 'Tags', hint }: { value: string[]; onChange: (v: string[]) => void; max?: number; label?: string; hint?: string }) {
  function toggle(t: string) {
    if (value.includes(t)) onChange(value.filter((x) => x !== t))
    else if (value.length < max) onChange([...value, t])
  }
  return (
    <div>
      <span className="label mb-1 block" aria-hidden="true">
        {label} <span className="normal-case">({value.length}/{max})</span>
      </span>
      {hint && <p className="mb-2 text-[13px] text-pencil-gray">{hint}</p>}
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={`${label}, ${value.length} of ${max} chosen`}>
        {TAGS.map((t) => {
          const on = value.includes(t)
          const full = !on && value.length >= max
          return (
            <button key={t} type="button" aria-pressed={on} onClick={() => toggle(t)} disabled={full} className={cx('min-h-8 rounded px-2.5 py-1.5 font-mono text-[11px] tracking-[0.053em] uppercase ring-1 transition', on ? 'bg-teal text-white ring-teal' : 'text-charcoal ring-line hover:ring-link', full && 'opacity-40')}>
              {t}
            </button>
          )
        })}
      </div>
    </div>
  )
}
