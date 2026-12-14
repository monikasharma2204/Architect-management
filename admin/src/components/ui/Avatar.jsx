import { cn } from '../../utils/cn'
import { initials } from '../../utils/format'

const SIZES = { sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-12 text-base' }

export default function Avatar({ name, src, size = 'md', className }) {
  const classes = cn('inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full', SIZES[size], className)
  if (src) return <img src={src} alt={name} className={cn(classes, 'object-cover')} />
  return (
    <span className={cn(classes, 'bg-bronze-deep font-semibold text-white')} aria-hidden="true">
      {initials(name)}
    </span>
  )
}
