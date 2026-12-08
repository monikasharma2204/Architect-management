import { Link } from 'react-router-dom'

const BASE_CLASSES =
  'inline-flex min-h-12 items-center justify-center gap-3 rounded-xs border px-7 py-3.5 text-xs font-semibold uppercase tracking-[0.18em] no-underline transition-colors duration-300 ease-elegant cursor-pointer'

const VARIANT_CLASSES = {
  primary: 'border-chocolate bg-chocolate text-ivory hover:border-bronze-deep hover:bg-bronze-deep',
  outline: 'border-chocolate bg-transparent text-chocolate hover:bg-chocolate hover:text-ivory',
  light: 'border-white/70 bg-transparent text-white hover:bg-white hover:text-chocolate',
  bronze: 'border-bronze bg-bronze text-white hover:border-cream hover:bg-cream hover:text-chocolate',
}

/**
 * One button style for the whole site.
 * Pass `to` for an internal route, `href` for an external or mail/tel link,
 * or neither for a plain <button>.
 */
export default function Button({ to, href, variant = 'primary', className = '', children, ...rest }) {
  const classes = `${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`

  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {children}
      </Link>
    )
  }

  if (href) {
    return (
      <a href={href} className={classes} {...rest}>
        {children}
      </a>
    )
  }

  return (
    <button type="button" className={classes} {...rest}>
      {children}
    </button>
  )
}
