import { cn } from '../../utils/cn'
import Icon from '../icons/Icon'

const TONES = {
  danger: 'bg-danger-soft text-danger',
  warning: 'bg-warning-soft text-warning',
  info: 'bg-info-soft text-info',
}

export default function Alert({ tone = 'danger', icon = tone === 'info' ? 'info' : 'alert', className, children }) {
  if (!children) return null
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex items-start gap-2 rounded-lg px-3 py-2 text-sm', TONES[tone], className)}>
      <Icon name={icon} size={16} className="mt-0.5 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  )
}
