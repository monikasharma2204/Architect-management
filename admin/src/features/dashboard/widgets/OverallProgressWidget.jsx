import DonutChart from '../../../components/charts/DonutChart'
import AsyncContent from '../../../components/ui/AsyncContent'
import { Skeleton } from '../../../components/ui/Skeleton'
import WidgetCard from '../../../components/ui/WidgetCard'
import { getProgress } from '../../../services/dashboard.service'
import { pluralize } from '../../../utils/date'
import { useWidgetData } from '../hooks/useWidgetData'

const SEGMENT_COLORS = {
  completed: 'var(--color-success)',
  remaining: 'var(--color-cream)',
}

const TASK_ROWS = [
  { key: 'done', label: 'Done', color: 'var(--color-success)' },
  { key: 'inProgress', label: 'In progress', color: '#a9c79d' },
  { key: 'notStarted', label: 'Yet to start', color: '#d9a23a' },
]

/**
 * Average progress of the active projects in scope (each project's progress is set on the project).
 * The work-item split is shown only when the projects have tasks, so nothing is estimated.
 */
export default function OverallProgressWidget({ className }) {
  const state = useWidgetData(getProgress)

  return (
    <WidgetCard title="Overall Project Progress" subtitle="Combined progress across all active projects." className={className}>
      <AsyncContent
        state={state}
        loading={<Skeleton className="mx-auto size-40 rounded-full" />}
        empty={{ icon: 'chart', title: 'No active projects', message: 'Progress appears once a project is marked active.' }}
      >
        {(data) => {
          const segments = data.segments.map((s) => ({ ...s, color: SEGMENT_COLORS[s.key] ?? 'var(--color-bronze)' }))
          return (
            <div className="flex flex-col items-center gap-5 @xl:flex-row @5xl:flex-col">
              <DonutChart segments={segments} centerValue={`${data.overall}%`} centerLabel="Overall" size={164} />
              <div className="w-full space-y-4">
                <ul className="space-y-2.5">
                  {segments.map((s) => (
                    <li key={s.key} className="flex items-center gap-2 text-xs">
                      <span className="size-3 shrink-0 rounded-sm ring-1 ring-line" style={{ backgroundColor: s.color }} />
                      <span className="flex-1 text-charcoal">{s.label}</span>
                      <span className="font-semibold text-chocolate">{s.value}%</span>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-muted">
                  Average of {data.projectCount} active {pluralize(data.projectCount, 'project')}.
                </p>
                {data.tasks && (
                  <div className="border-t border-line pt-3">
                    <p className="mb-2 text-xs font-medium text-chocolate">
                      Work items ({data.tasks.total})
                    </p>
                    <ul className="space-y-2">
                      {TASK_ROWS.map((row) => (
                        <li key={row.key} className="flex items-center gap-2 text-xs">
                          <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: row.color }} />
                          <span className="flex-1 text-charcoal">{row.label}</span>
                          <span className="font-semibold text-chocolate">{data.tasks[row.key]}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )
        }}
      </AsyncContent>
    </WidgetCard>
  )
}
