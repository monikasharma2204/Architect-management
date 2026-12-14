import { Link } from 'react-router-dom'
import Icon from '../icons/Icon'

/** Title row of a dashboard card: optional icon, title with count, subtitle and a "View All" link. */
export default function SectionHeader({ icon, title, count, subtitle, action }) {
  return (
    <header className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-ivory text-chocolate">
            <Icon name={icon} size={18} />
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-xl leading-tight">
            {title}
            {count != null && <span className="text-bronze-deep"> ({count})</span>}
          </h2>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
      </div>
      {action && (
        <Link
          to={action.to}
          className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md px-1 text-xs font-medium text-chocolate hover:text-bronze-deep"
        >
          {action.label}
          <Icon name="arrow-right" size={14} />
        </Link>
      )}
    </header>
  )
}
