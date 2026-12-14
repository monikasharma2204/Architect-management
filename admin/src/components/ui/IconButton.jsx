import { forwardRef } from 'react'
import { cn } from '../../utils/cn'
import Icon from '../icons/Icon'

/** Square, touch-friendly (44px) icon-only button. `label` is required for screen readers. */
const IconButton = forwardRef(function IconButton({ icon, label, className, children, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'relative inline-flex size-11 items-center justify-center rounded-lg text-chocolate transition-colors hover:bg-cream/70',
        className,
      )}
      {...rest}
    >
      <Icon name={icon} size={20} />
      {children}
    </button>
  )
})

export default IconButton
