import { Link } from 'react-router-dom'
import AsyncContent from '../../../components/ui/AsyncContent'
import WidgetCard from '../../../components/ui/WidgetCard'
import Icon from '../../../components/icons/Icon'
import { ALERT_TONES } from '../../../config/dashboard'
import { getAlerts } from '../../../services/dashboard.service'
import { cn } from '../../../utils/cn'
import { useWidgetData } from '../hooks/useWidgetData'

export default function KeyAlertsWidget({ className }) {
  const state = useWidgetData(getAlerts)

  return (
    <WidgetCard icon="bell" title="Key Actions & Alerts" subtitle="Critical items that need your attention." className={className}>
      <AsyncContent state={state} empty={{ icon: 'check-circle', title: 'No alerts', message: 'Everything is on schedule.' }}>
        {(alerts) => (
          <ul className="space-y-2">
            {alerts.map((alert) => {
              const tone = ALERT_TONES[alert.severity] ?? ALERT_TONES.info
              return (
                <li key={alert.id}>
                  <Link to={alert.to} className={cn('group flex min-h-14 items-center gap-3 rounded-xl px-3 py-2.5', tone.classes)}>
                    <Icon name={tone.icon} size={22} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-chocolate">{alert.title}</span>
                      <span className="block truncate text-xs text-muted">{alert.detail}</span>
                    </span>
                    <Icon name="chevron-right" size={18} className="text-chocolate transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </AsyncContent>
    </WidgetCard>
  )
}
