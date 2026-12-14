import { cn } from '../../utils/cn'
import Card from './Card'
import SectionHeader from './SectionHeader'

/** Standard dashboard card: header + body. */
export default function WidgetCard({ className, bodyClassName, children, ...header }) {
  return (
    <Card className={cn('flex min-w-0 flex-col p-4 sm:p-5', className)}>
      <SectionHeader {...header} />
      <div className={cn('mt-4 flex-1', bodyClassName)}>{children}</div>
    </Card>
  )
}
