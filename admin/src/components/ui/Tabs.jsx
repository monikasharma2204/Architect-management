import { NavLink } from 'react-router-dom'
import { cn } from '../../utils/cn'

/** Route-based tabs. tabs: [{ to, label, end? }] */
export default function Tabs({ tabs, label }) {
  return (
    <nav aria-label={label} className="-mx-1 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line px-1 scrollbar-thin">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            cn(
              '-mb-px inline-flex min-h-11 shrink-0 items-center border-b-2 px-3 text-sm font-medium transition-colors',
              isActive ? 'border-bronze text-chocolate' : 'border-transparent text-muted hover:text-chocolate',
            )
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
