import Card from '../../../components/ui/Card'
import ErrorState from '../../../components/ui/ErrorState'
import { Skeleton } from '../../../components/ui/Skeleton'
import Icon from '../../../components/icons/Icon'
import { STAT_CARDS } from '../../../config/dashboard'
import { getStats } from '../../../services/dashboard.service'
import { cn } from '../../../utils/cn'
import { useWidgetData } from '../hooks/useWidgetData'

const TONES = {
  neutral: { card: 'bg-white/80', icon: 'text-chocolate' },
  success: { card: 'bg-success-soft/60', icon: 'text-success' },
  warning: { card: 'bg-warning-soft/70', icon: 'text-warning' },
  bronze: { card: 'bg-cream/80', icon: 'text-bronze-deep' },
}

const GRID = 'grid grid-cols-2 gap-3 @xl:grid-cols-3 sm:gap-4 @5xl:grid-cols-5'
const LAST_WIDE = '[&>*:last-child]:col-span-2 @xl:[&>*:last-child]:col-span-1'

export default function StatCards() {
  const state = useWidgetData(getStats)

  if (state.error) {
    return (
      <Card>
        <ErrorState message={state.error.message} onRetry={state.reload} />
      </Card>
    )
  }

  return (
    <ul className={cn(GRID, LAST_WIDE)} aria-label="Project statistics" aria-busy={state.isLoading}>
      {STAT_CARDS.map((stat) => {
        const tone = TONES[stat.tone] ?? TONES.neutral
        const value = state.data?.[stat.key]
        return (
          <li key={stat.key}>
            <Card as="div" className={cn('flex h-full items-center gap-3 p-4 sm:gap-4 sm:p-5', tone.card)}>
              <Icon name={stat.icon} size={36} strokeWidth={1.4} className={cn('hidden sm:block', tone.icon)} />
              <Icon name={stat.icon} size={26} strokeWidth={1.5} className={cn('sm:hidden', tone.icon)} />
              <div className="min-w-0">
                {state.isLoading && value == null ? (
                  <Skeleton className="mb-1 h-8 w-10" />
                ) : (
                  <p className="font-serif text-3xl font-semibold leading-none text-chocolate sm:text-4xl">{value ?? 0}</p>
                )}
                <p className="mt-1 text-sm font-medium leading-tight text-chocolate">{stat.label}</p>
                <p className="mt-0.5 hidden text-xs leading-snug text-muted sm:block">{stat.hint}</p>
              </div>
            </Card>
          </li>
        )
      })}
    </ul>
  )
}
