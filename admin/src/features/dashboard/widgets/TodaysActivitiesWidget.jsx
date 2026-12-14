import AsyncContent from '../../../components/ui/AsyncContent'
import WidgetCard from '../../../components/ui/WidgetCard'
import Icon from '../../../components/icons/Icon'
import { ACTIVITY_TYPES } from '../../../config/dashboard'
import { useNow } from '../../../hooks/useNow'
import { getTodaysActivities } from '../../../services/dashboard.service'
import { relativeTime } from '../../../utils/date'
import { useWidgetData } from '../hooks/useWidgetData'

export default function TodaysActivitiesWidget({ className }) {
  const state = useWidgetData(getTodaysActivities)
  const now = useNow()

  return (
    <WidgetCard icon="clock" title="Today's Activities" subtitle="Updates from site and office today." className={className}>
      <AsyncContent state={state} empty={{ icon: 'clock', title: 'No activity yet today', message: 'Uploads, reports and issues will appear here.' }}>
        {(items) => (
          <ul className="divide-y divide-line">
            {items.map((item) => {
              const type = ACTIVITY_TYPES[item.type] ?? { icon: 'info' }
              return (
                <li key={item.id} className="flex min-h-12 items-center gap-3 py-2">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-ivory text-bronze-deep">
                    <Icon name={type.icon} size={18} />
                  </span>
                  <p className="min-w-0 flex-1 text-sm text-charcoal">
                    {item.title}
                    {item.site && <span className="text-muted"> – {item.site}</span>}
                  </p>
                  <time dateTime={item.at} className="shrink-0 text-xs text-muted">
                    {relativeTime(item.at, now)}
                  </time>
                </li>
              )
            })}
          </ul>
        )}
      </AsyncContent>
    </WidgetCard>
  )
}
