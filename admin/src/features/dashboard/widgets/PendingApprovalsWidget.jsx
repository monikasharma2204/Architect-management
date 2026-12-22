import AsyncContent from '../../../components/ui/AsyncContent'
import Button from '../../../components/ui/Button'
import WidgetCard from '../../../components/ui/WidgetCard'
import Icon from '../../../components/icons/Icon'
import { APPROVAL_TYPES } from '../../../config/dashboard'
import { useNow } from '../../../hooks/useNow'
import { getPendingApprovals } from '../../../services/dashboard.service'
import { formatINR } from '../../../utils/format'
import { relativeTime } from '../../../utils/date'
import { useWidgetData } from '../hooks/useWidgetData'

const ACTION_LABELS = { review: 'Review', approve: 'Approve' }
const FALLBACK = { icon: 'document', label: 'Request', to: () => '/' }

/**
 * Items waiting for a decision. The Server says per item whether the signed-in user may decide it
 * on that project (`canDecide`); others see the item with a View link instead of Review.
 */
export default function PendingApprovalsWidget({ className }) {
  const state = useWidgetData(getPendingApprovals)
  const now = useNow()

  return (
    <WidgetCard
      icon="user-check"
      title="Pending Approvals"
      count={state.data?.total}
      subtitle="Items awaiting your review and approval."
      action={{ label: 'View All', to: '/drawings?tab=review' }}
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
              const type = APPROVAL_TYPES[item.type] ?? FALLBACK
              const details = [
                item.site,
                item.amount != null ? formatINR(item.amount) : null,
                item.requestedBy ? `by ${item.requestedBy}` : null,
                item.createdAt ? relativeTime(item.createdAt, now) : item.meta,
              ].filter(Boolean)
              return (
                <li key={item.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-ivory text-chocolate" title={type.label}>
                    <Icon name={type.icon} size={19} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-chocolate">{item.title}</p>
                    <p className="truncate text-xs text-muted">{details.join(' · ')}</p>
                  </div>
                  <Button to={type.to(item)} variant={item.canDecide ? 'outline' : 'ghost'} size="sm" className="shrink-0 rounded-full">
                    {item.canDecide ? (ACTION_LABELS[item.action] ?? 'Review') : 'View'}
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </AsyncContent>
    </WidgetCard>
  )
}
