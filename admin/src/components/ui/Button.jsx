import { Link } from 'react-router-dom'
import { cn } from '../../utils/cn'
import Icon from '../icons/Icon'

const BASE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-50'

const VARIANTS = {
  primary: 'border-chocolate bg-chocolate text-ivory hover:border-bronze-deep hover:bg-bronze-deep',
  bronze: 'border-bronze-deep bg-bronze-deep text-white hover:bg-chocolate hover:border-chocolate',
  outline: 'border-line-strong bg-white text-chocolate hover:border-chocolate hover:bg-cream/60',
  ghost: 'border-transparent bg-transparent text-chocolate hover:bg-cream/70',
  danger: 'border-danger bg-danger text-white hover:bg-[#8f3424] hover:border-[#8f3424]',
}

const SIZES = {
  md: '',
  sm: 'min-h-9 px-3 text-xs',
}

/** One button for the app. Pass `to` for a route link, otherwise renders a <button>. */
export default function Button({ to, variant = 'primary', size = 'md', icon, className, children, ...rest }) {
  const classes = cn(BASE, VARIANTS[variant], SIZES[size], className)
  const content = (
    <>
      {icon && <Icon name={icon} size={size === 'sm' ? 16 : 18} />}
      {children}
    </>
  )

  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {content}
      </Link>
    )
  }
  return (
    <button type="button" className={classes} {...rest}>
      {content}
    </button>
  )
}
