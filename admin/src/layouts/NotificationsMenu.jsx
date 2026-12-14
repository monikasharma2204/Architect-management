import { useState } from 'react'
import { Link } from 'react-router-dom'
import Dropdown from '../components/ui/Dropdown'
import IconButton from '../components/ui/IconButton'
import { SkeletonRows } from '../components/ui/Skeleton'
import ErrorState from '../components/ui/ErrorState'
import EmptyState from '../components/ui/EmptyState'
import { useAsync } from '../hooks/useAsync'
import { useNow } from '../hooks/useNow'
import { listNotifications, markAllNotificationsRead } from '../services/notifications.service'
import { cn } from '../utils/cn'
import { relativeTime } from '../utils/date'

export default function NotificationsMenu() {
  const state = useAsync(listNotifications)
  const [readAll, setReadAll] = useState(false)
  const now = useNow()
  const items = (state.data ?? []).map((n) => (readAll ? { ...n, readAt: n.readAt ?? new Date().toISOString() } : n))
  const unread = items.filter((n) => !n.readAt).length

  const markAll = async () => {
    await markAllNotificationsRead()
    setReadAll(true)
  }

  return (
    <Dropdown
      panelClassName="w-80"
      trigger={(props) => (
        <IconButton icon="bell" label={unread ? `Notifications, ${unread} unread` : 'Notifications'} {...props}>
          {unread > 0 && (
            <span className="absolute right-1.5 top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[0.65rem] font-semibold leading-4 text-white">
              {unread}
            </span>
          )}
        </IconButton>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between px-2 pb-2 pt-1">
            <p className="font-medium text-chocolate">Notifications</p>
            {unread > 0 && (
              <button type="button" onClick={markAll} className="min-h-9 text-xs font-medium text-bronze-deep hover:underline">
                Mark all as read
              </button>
            )}
          </div>
          {state.isLoading && !state.data && <div className="p-2"><SkeletonRows rows={3} /></div>}
          {state.error && <ErrorState message={state.error.message} onRetry={state.reload} />}
          {state.data && items.length === 0 && <EmptyState icon="bell" title="You're all caught up" />}
          <ul className="max-h-96 space-y-1 overflow-y-auto">
            {items.map((n) => (
              <li key={n.id}>
                <Link
                  to={n.to ?? '/'}
                  onClick={close}
                  className={cn('flex gap-3 rounded-lg px-2 py-2.5 hover:bg-ivory', !n.readAt && 'bg-ivory/60')}
                >
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-bronze')} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-chocolate">{n.title}</span>
                    <span className="block truncate text-xs text-muted">{n.body}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">{relativeTime(n.at, now)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Dropdown>
  )
}
