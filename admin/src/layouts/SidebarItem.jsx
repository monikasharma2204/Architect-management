import { NavLink } from 'react-router-dom'
import Icon from '../components/icons/Icon'
import { cn } from '../utils/cn'

export default function SidebarItem({ module, simple, collapsed, onNavigate }) {
  return (
    <li>
      <NavLink
        to={module.path}
        end={module.path === '/'}
        onClick={onNavigate}
        title={collapsed ? module.label : undefined}
        className={({ isActive }) =>
          cn(
            'group flex min-h-11 items-start gap-3 rounded-xl px-3 py-2.5 transition-colors duration-200',
            collapsed && 'justify-center px-0',
            simple && 'min-h-13 items-center!',
            isActive ? 'bg-sidebar-active text-white' : 'text-ivory/80 hover:bg-sidebar-hover hover:text-white',
          )
        }
      >
        <Icon name={module.icon} size={simple ? 24 : 20} className={simple ? undefined : 'mt-0.5'} />
        {!collapsed && (
          <span className="min-w-0">
            <span className={cn('block font-medium leading-snug', simple ? 'text-base' : 'text-[0.9rem]')}>{module.label}</span>
            {!simple && (
              <span className="block text-xs leading-snug text-ivory/55 group-hover:text-ivory/70">
                {module.description}
              </span>
            )}
          </span>
        )}
        {collapsed && <span className="sr-only">{module.label}</span>}
      </NavLink>
    </li>
  )
}
