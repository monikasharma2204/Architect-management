import AsyncContent from '../../../components/ui/AsyncContent'
import Badge from '../../../components/ui/Badge'
import WidgetCard from '../../../components/ui/WidgetCard'
import { SEVERITY } from '../../../config/dashboard'
import { getOpenIssues } from '../../../services/dashboard.service'
import { formatDate } from '../../../utils/date'
import { useWidgetData } from '../hooks/useWidgetData'

const DOT = { danger: 'bg-danger', warning: 'bg-warning', info: 'bg-info' }

export default function OpenIssuesWidget({ className }) {
  const state = useWidgetData(getOpenIssues)

  return (
    <WidgetCard
      icon="alert"
      title="Open Issues"
      count={state.data?.total}
      subtitle="Active issues requiring closure or coordination."
      action={{ label: 'View All', to: '/issues' }}
      className={className}
    >
      <AsyncContent
        state={state}
        isEmpty={(data) => !data?.items?.length}
        empty={{ icon: 'check-circle', title: 'No open issues', message: 'New site issues will appear here.' }}
      >
        {({ items }) => (
          <ul className="divide-y divide-line">
            {items.map((issue) => {
              const severity = SEVERITY[issue.severity] ?? SEVERITY.low
              return (
                <li key={issue.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className={`size-2 shrink-0 rounded-full ${DOT[severity.tone]}`} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-chocolate">{issue.title}</p>
                    <p className="text-xs text-muted">
                      {issue.site} · Raised {formatDate(issue.raisedAt)}
                    </p>
                  </div>
                  <Badge tone={severity.tone}>{severity.label}</Badge>
                </li>
              )
            })}
          </ul>
        )}
      </AsyncContent>
    </WidgetCard>
  )
}
