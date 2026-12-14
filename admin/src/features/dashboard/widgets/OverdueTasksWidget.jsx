import AsyncContent from '../../../components/ui/AsyncContent'
import Badge from '../../../components/ui/Badge'
import WidgetCard from '../../../components/ui/WidgetCard'
import Icon from '../../../components/icons/Icon'
import { useNow } from '../../../hooks/useNow'
import { getOverdueTasks } from '../../../services/dashboard.service'
import { daysOverdue, formatDate, pluralize } from '../../../utils/date'
import { useWidgetData } from '../hooks/useWidgetData'

export default function OverdueTasksWidget({ className }) {
  const state = useWidgetData(getOverdueTasks)
  const now = useNow()

  return (
    <WidgetCard
      icon="check-square"
      title="Overdue Tasks"
      count={state.data?.total}
      subtitle="Tasks past their due date across projects."
      action={{ label: 'View All', to: '/tasks' }}
      className={className}
    >
      <AsyncContent
        state={state}
        isEmpty={(data) => !data?.items?.length}
        empty={{ icon: 'check-circle', title: 'No overdue tasks', message: 'Every task is within its due date.' }}
      >
        {({ items }) => (
          <ul className="divide-y divide-line">
            {items.map((task) => {
              const days = daysOverdue(task.dueDate, now)
              return (
                <li key={task.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <Icon name="clock" size={18} className="text-danger" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-chocolate">{task.title}</p>
                    <p className="text-xs text-muted">
                      {task.site} · Due {formatDate(task.dueDate)}
                    </p>
                  </div>
                  <Badge tone="danger">
                    {days} {pluralize(days, 'day')} overdue
                  </Badge>
                </li>
              )
            })}
          </ul>
        )}
      </AsyncContent>
    </WidgetCard>
  )
}
