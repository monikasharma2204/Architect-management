import { Link } from 'react-router-dom'
import AsyncContent from '../../../components/ui/AsyncContent'
import WidgetCard from '../../../components/ui/WidgetCard'
import Icon from '../../../components/icons/Icon'
import { PENDING_ACTIONS } from '../../../config/dashboard'
import { getPendingActions } from '../../../services/dashboard.service'
import { pluralize } from '../../../utils/date'
import { useSession } from '../../auth/sessionContext'
import { useProjectScope } from '../../projects/projectScopeContext'
import { useWidgetData } from '../hooks/useWidgetData'

export default function PendingActionsWidget({ className }) {
  const state = useWidgetData(getPendingActions)
  const { can } = useSession()
  const { projectId } = useProjectScope()

  // Keep only actions the UI knows how to show, that the user may perform, and that have work waiting.
  const visible = (state.data ?? [])
    .map((item) => ({ ...item, config: PENDING_ACTIONS[item.key] }))
    .filter((item) => item.config && item.count > 0 && can(item.config.permission, projectId))
  const filtered = { ...state, data: state.data && visible }

  return (
    <WidgetCard icon="clipboard" title="Pending Actions" subtitle="Work waiting on you, by type." className={className}>
      <AsyncContent state={filtered} empty={{ icon: 'check-circle', title: 'All caught up', message: 'Nothing needs your action right now.' }}>
        {(items) => (
          <ul className="divide-y divide-line">
            {items.map(({ key, count, config }) => (
              <li key={key}>
                <Link
                  to={config.to}
                  className="group flex min-h-12 items-center gap-3 rounded-lg px-1 py-2 hover:bg-ivory"
                >
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-ivory text-chocolate group-hover:bg-cream">
                    <Icon name={config.icon} size={18} />
                  </span>
                  <span className="flex-1 text-sm text-charcoal">
                    {config.verb} <span className="font-semibold text-chocolate">{count}</span>{' '}
                    {pluralize(count, ...config.noun)}
                  </span>
                  <Icon name="arrow-right" size={16} className="text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-chocolate" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </AsyncContent>
    </WidgetCard>
  )
}
