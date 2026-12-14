import AsyncContent from '../../../components/ui/AsyncContent'
import Button from '../../../components/ui/Button'
import WidgetCard from '../../../components/ui/WidgetCard'
import Icon from '../../../components/icons/Icon'
import { APPROVAL_TYPES } from '../../../config/dashboard'
import { getPendingApprovals } from '../../../services/dashboard.service'
import { formatINR } from '../../../utils/format'
import Can from '../../auth/Can'
import { useWidgetData } from '../hooks/useWidgetData'

const ACTION_LABELS = { review: 'Review', approve: 'Approve' }

export default function PendingApprovalsWidget({ className }) {
  const state = useWidgetData(getPendingApprovals)

  return (
    <WidgetCard
      icon="user"
      title="Pending Approvals"
      count={state.data?.total}
      subtitle="Items awaiting your review and approval."
      action={{ label: 'View All', to: '/projects' }}
      className={className}
    >
      <AsyncContent
        state={state}
        isEmpty={(data) => !data?.items?.length}
        empty={{ icon: 'check-circle', title: 'No approvals waiting', message: 'New requests will show up here.' }}
      >
        {({ items }) => (
          <ul className="divide-y divide-line">
            {items.map((item) => {
              const type = APPROVAL_TYPES[item.type] ?? { icon: 'document', to: '/' }
              const meta = item.amount != null ? formatINR(item.amount) : item.meta
              return (
                <li key={item.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <Icon name={type.icon} size={20} className="text-chocolate" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-chocolate">{item.title}</p>
                    <p className="truncate text-xs text-muted">
                      {item.site}
                      {meta && ` · ${meta}`}
                    </p>
                  </div>
                  <Can permission="approvals.decide">
                    <Button to={type.to} variant="outline" size="sm" className="rounded-full">
                      {ACTION_LABELS[item.action] ?? 'Review'}
                    </Button>
                  </Can>
                </li>
              )
            })}
          </ul>
        )}
      </AsyncContent>
    </WidgetCard>
  )
}
