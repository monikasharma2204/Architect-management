import DonutChart from '../../../components/charts/DonutChart'
import AsyncContent from '../../../components/ui/AsyncContent'
import { Skeleton } from '../../../components/ui/Skeleton'
import WidgetCard from '../../../components/ui/WidgetCard'
import { getProgress } from '../../../services/dashboard.service'
import { useWidgetData } from '../hooks/useWidgetData'

const SEGMENT_COLORS = {
  completed: 'var(--color-success)',
  in_progress: '#a9c79d',
  pending: '#d9a23a',
}

export default function OverallProgressWidget({ className }) {
  const state = useWidgetData(getProgress)

  return (
    <WidgetCard title="Overall Project Progress" subtitle="Combined progress across all active projects." className={className}>
      <AsyncContent
        state={state}
        loading={<Skeleton className="mx-auto size-40 rounded-full" />}
        empty={{ icon: 'chart', title: 'No progress to show', message: 'Progress appears once a project is active.' }}
      >
        {(data) => {
          const segments = data.segments.map((s) => ({ ...s, color: SEGMENT_COLORS[s.key] ?? 'var(--color-bronze)' }))
          return (
            <div className="flex flex-col items-center gap-5 @xl:flex-row @5xl:flex-col">
              <DonutChart segments={segments} centerValue={`${data.overall}%`} centerLabel="Overall Progress" size={168} />
              <ul className="w-full space-y-3">
                {segments.map((s) => (
                  <li key={s.key} className="flex items-center gap-2 text-xs">
                    <span className="size-3 shrink-0 rounded-sm" style={{ backgroundColor: s.color }} />
                    <span className="flex-1 text-charcoal">{s.label}</span>
                    <span className="font-semibold text-chocolate">{s.value}%</span>
                  </li>
                ))}
              </ul>
            </div>
          )
        }}
      </AsyncContent>
    </WidgetCard>
  )
}
