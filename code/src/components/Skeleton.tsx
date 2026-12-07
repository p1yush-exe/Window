import { cx } from './ui'

/**
 * Loading placeholders shaped like the content they stand in for. The wrapper is a
 * polite status region so screen readers hear "Loading …" once; the grey blocks
 * themselves are hidden from assistive tech.
 */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cx('skeleton rounded-xl', className)} />
}

function Loading({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="status" aria-live="polite" className={className}>
      <span className="sr-only">Loading {label}…</span>
      {children}
    </div>
  )
}

/** The swipe deck: one card with photo, title and two text lines. */
export function FeedSkeleton() {
  return (
    <Loading label="products near you" className="relative flex flex-1 flex-col">
      <div className="mx-auto mt-1 flex w-full max-w-sm justify-center gap-1.5 px-4 md:max-w-md">
        <Skeleton className="h-7 w-28 rounded" />
        <Skeleton className="h-7 w-16 rounded" />
      </div>
      <div className="mx-auto mt-5 w-full max-w-sm px-4 md:max-w-md" style={{ height: 'min(62vh, 600px)' }}>
        <div className="flex h-full flex-col rounded-2xl border-2 border-faded-gray bg-white p-3">
          <Skeleton className="flex-1" />
          <Skeleton className="mt-3 h-6 w-2/3" />
          <Skeleton className="mt-2 h-4 w-full" />
          <Skeleton className="mt-1.5 h-4 w-4/5" />
        </div>
      </div>
    </Loading>
  )
}

/** Header + two-column product tiles (bag, shop page). */
export function GridSkeleton({ label = 'items', count = 4, header = true }: { label?: string; count?: number; header?: boolean }) {
  return (
    <Loading label={label} className="px-4 pt-4">
      {header && (
        <>
          <Skeleton className="mb-2 h-3 w-20 rounded" />
          <Skeleton className="mb-5 h-9 w-48" />
          <Skeleton className="mb-4 h-10 w-full rounded" />
        </>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="border-2 border-faded-gray bg-white">
            <Skeleton className="aspect-[3/4] w-full rounded-none" />
            <div className="space-y-2 p-2.5">
              <Skeleton className="h-3 w-16 rounded" />
              <Skeleton className="h-4 w-full rounded" />
            </div>
          </li>
        ))}
      </ul>
    </Loading>
  )
}

/** Header + rows with a thumbnail and two lines (alerts, chats, seller lists, support). */
export function ListSkeleton({ label = 'items', count = 4, header = true, thumb = true }: { label?: string; count?: number; header?: boolean; thumb?: boolean }) {
  return (
    <Loading label={label} className="px-4 pt-4">
      {header && (
        <>
          <Skeleton className="mb-2 h-3 w-24 rounded" />
          <Skeleton className="mb-5 h-9 w-56" />
        </>
      )}
      <ul className="space-y-3" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <li key={i} className="flex gap-3 border-2 border-faded-gray bg-white p-3">
            {thumb && <Skeleton className="h-16 w-14 shrink-0" />}
            <div className="flex-1 space-y-2 py-1">
              <Skeleton className="h-4 w-2/3 rounded" />
              <Skeleton className="h-3 w-1/3 rounded" />
              <Skeleton className="h-3 w-5/6 rounded" />
            </div>
          </li>
        ))}
      </ul>
    </Loading>
  )
}

/** Big photo then title, price and paragraph (product page, shop page header). */
export function DetailSkeleton({ label = 'details', wide = false }: { label?: string; wide?: boolean }) {
  return (
    <Loading label={label} className="pb-6">
      <Skeleton className={cx('mx-auto w-full rounded-none', wide ? 'aspect-[16/9]' : 'aspect-[3/4] max-w-md')} />
      <div className="space-y-3 px-4 pt-4">
        <div className="flex gap-1.5">
          <Skeleton className="h-6 w-20 rounded-lg" />
          <Skeleton className="h-6 w-16 rounded-lg" />
        </div>
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-full rounded" />
        <Skeleton className="h-4 w-11/12 rounded" />
        <Skeleton className="h-4 w-2/3 rounded" />
      </div>
    </Loading>
  )
}

/** Chat thread: alternating bubbles. */
export function ChatSkeleton() {
  return (
    <Loading label="conversation" className="fixed inset-0 z-40 flex flex-col bg-canvas pt-[var(--safe-top)]">
      <div className="flex items-center gap-3 border-b border-faded-gray bg-white px-3 py-2">
        <Skeleton className="h-9 w-9 rounded" />
        <Skeleton className="h-9 w-9 rounded-full" />
        <div className="flex-1 space-y-1.5">
          <Skeleton className="h-4 w-32 rounded" />
          <Skeleton className="h-3 w-20 rounded" />
        </div>
      </div>
      <div className="flex-1 space-y-3 px-3 py-6" aria-hidden="true">
        {[60, 45, 70, 35, 55].map((w, i) => (
          <div key={i} className={cx('flex', i % 2 ? 'justify-end' : 'justify-start')}>
            <div style={{ width: `${w}%` }} className="skeleton h-10 rounded-2xl" />
          </div>
        ))}
      </div>
    </Loading>
  )
}

/** Stacked form sections (profile pages, shop management). */
export function FormSkeleton({ label = 'your details', sections = 2 }: { label?: string; sections?: number }) {
  return (
    <Loading label={label} className="px-4 pt-4">
      <Skeleton className="mb-2 h-3 w-24 rounded" />
      <Skeleton className="mb-5 h-9 w-52" />
      <div className="space-y-5" aria-hidden="true">
        {Array.from({ length: sections }, (_, i) => (
          <div key={i} className="space-y-3 border-2 border-faded-gray bg-white p-4">
            <Skeleton className="h-3 w-20 rounded" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ))}
      </div>
    </Loading>
  )
}
