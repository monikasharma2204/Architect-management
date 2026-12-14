import AsyncContent from '../../../components/ui/AsyncContent'
import WidgetCard from '../../../components/ui/WidgetCard'
import Icon from '../../../components/icons/Icon'
import { ACTIVITY_TYPES } from '../../../config/dashboard'
import { useNow } from '../../../hooks/useNow'
import { getRecentActivity } from '../../../services/dashboard.service'
import { cn } from '../../../utils/cn'
import { relativeTime } from '../../../utils/date'
import { useWidgetData } from '../hooks/useWidgetData'

const ICON_TONES = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  bronze: 'bg-cream text-bronze-deep',
}

/** Vertical timeline when the content area is narrow, horizontal when wide. */
export default function RecentActivityWidget({ className }) {
  const state = useWidgetData(getRecentActivity)
  const now = useNow()

  return (
    <WidgetCard
      icon="document"
      title="Recent Activity"
      subtitle="Latest updates across all projects and modules."
      action={{ label: 'View Activity Log', to: '/reports' }}
      className={className}
    >
      <AsyncContent state={state} empty={{ icon: 'clock', title: 'No recent activity' }}>
        {(items) => (
          <ol className="grid gap-5 @5xl:grid-cols-5 @5xl:gap-4">
            {items.map((item, index) => {
              const type = ACTIVITY_TYPES[item.type] ?? { icon: 'info', tone: 'bronze' }
              const isLast = index === items.length - 1
              return (
                <li key={item.id} className="relative flex gap-3 @5xl:flex-col">
                  {!isLast && (
                    <>
                      <span className="absolute bottom-[-1.25rem] left-5 top-11 border-l border-dashed border-line-strong @5xl:hidden" aria-hidden="true" />
                      <span className="absolute left-12 right-0 top-5 hidden border-t border-dashed border-line-strong @5xl:block" aria-hidden="true" />
                    </>
                  )}
                  <span className={cn('relative inline-flex size-10 shrink-0 items-center justify-center rounded-full', ICON_TONES[type.tone] ?? ICON_TONES.bronze)}>
                    <Icon name={type.icon} size={18} />
                  </span>
                  <div className="min-w-0 @5xl:pr-2">
                    <p className="text-sm font-medium text-chocolate">{item.title}</p>
                    <p className="text-xs text-muted">{item.detail}</p>
                    <time dateTime={item.at} className="text-xs text-muted">
                      {relativeTime(item.at, now)}
                    </time>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </AsyncContent>
    </WidgetCard>
  )
}
