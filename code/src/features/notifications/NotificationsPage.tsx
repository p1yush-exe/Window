import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Button, EmptyState, ErrorBanner, PageHeader, cx } from '@/components/ui'
import { ListSkeleton } from '@/components/Skeleton'
import { useSession } from '@/features/auth/AuthProvider'
import { listenNotifications, markAllNotificationsRead, markNotificationRead } from '@/lib/db'
import { timeAgo } from '@/lib/format'
import { telemetry } from '@/lib/telemetry'
import type { AppNotification } from '@/lib/types'
import { Bell } from '@/components/icons'

export function NotificationsPage() {
  const { profile } = useSession()
  const [items, setItems] = useState<AppNotification[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const seen = new Set<string>()
    const openedAt = Date.now()
    return listenNotifications(
      profile.uid,
      (n) => {
        for (const x of n) {
          if (seen.has(x.id)) continue
          seen.add(x.id)
          const sentAt = (x as AppNotification & { sentAt?: number }).sentAt
          if (sentAt && sentAt > openedAt) telemetry.record('availability_sync_ms', Date.now() - sentAt)
        }
        setItems(n)
      },
      (e) => setError(e.message),
    )
  }, [profile.uid])

  if (!items) return <ListSkeleton label="alerts" thumb={false} />
  const unread = items.filter((i) => !i.read)

  return (
    <div className="px-4 pt-4">
      <PageHeader
        title="Alerts"
        subtitle="Stock updates, matches and refunds"
        right={
          unread.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={() => void markAllNotificationsRead(profile.uid, unread.map((u) => u.id))}>
              Mark all as read
            </Button>
          ) : undefined
        }
      />
      <ErrorBanner message={error} />
      {items.length === 0 ? (
        <EmptyState icon={<Bell size={28} strokeWidth={1.75} absoluteStrokeWidth />} title="No alerts yet" body="Stock updates, accepted likes and refunds show up here." />
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <Link
                to={n.type === 'superswipe' && n.matchId ? `/vendor/chat/${n.matchId}` : n.type === 'refund' ? '/bag' : n.matchId && n.type !== 'like' ? `/bag/chat/${n.matchId}` : n.productId ? `/product/${n.productId}` : '#'}
                onClick={() => {
                  if (!n.read) void markNotificationRead(profile.uid, n.id)
                }}
                className={cx('block rounded-2xl border-2 bg-white p-3', n.read ? 'border-faded-gray' : 'border-teal')}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className={cx('text-sm', n.read ? 'font-medium' : 'font-bold')}>{!n.read && <span className="sr-only">Unread: </span>}{n.title}</p>
                  <span className="shrink-0 text-xs text-pencil-gray">{timeAgo(n.createdAt)}</span>
                </div>
                <p className="text-sm text-charcoal">{n.body}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
