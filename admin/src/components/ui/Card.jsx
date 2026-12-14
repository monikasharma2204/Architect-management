import { cn } from '../../utils/cn'

export default function Card({ as: Tag = 'section', className, children, ...rest }) {
  return (
    <Tag className={cn('rounded-2xl border border-line bg-white/80 shadow-card', className)} {...rest}>
      {children}
    </Tag>
  )
}
