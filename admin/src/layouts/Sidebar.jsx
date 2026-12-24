import { useEffect } from 'react'
import Icon from '../components/icons/Icon'
import { useSession } from '../features/auth/sessionContext'
import { useLanguage } from '../i18n/languageContext'
import { cn } from '../utils/cn'
import SidebarItem from './SidebarItem'
import { useVisibleModules } from './useVisibleModules'

function Brand({ collapsed }) {
  if (collapsed) {
    return (
      <span className="mx-auto font-serif text-2xl font-semibold text-ivory" aria-label="Aditya Constructions">
        AC
      </span>
    )
  }
  return (
    <div className="min-w-0">
      <p className="truncate font-serif text-2xl font-semibold leading-tight text-ivory">Aditya Constructions</p>
      <p className="text-xs text-ivory/60">Construction &amp; Project Management</p>
    </div>
  )
}

function NavList({ collapsed, onNavigate }) {
  const modules = useVisibleModules()
  const { portal } = useSession()
  const { t } = useLanguage()
  // The role portals have few entries: larger, translated, without descriptions.
  const simple = portal !== 'admin'
  return (
    <nav aria-label="Main" className="scrollbar-thin flex-1 overflow-y-auto px-3 pb-4">
      <ul className="space-y-1">
        {modules.map((module) => (
          <SidebarItem key={module.key} module={simple ? { ...module, label: t(`nav.${module.key}`) } : module} simple={simple} collapsed={collapsed} onNavigate={onNavigate} />
        ))}
      </ul>
    </nav>
  )
}

/**
 * Desktop (lg and up): a sticky column that collapses to an icon rail.
 * Below lg: a slide-in drawer opened from the header's menu button.
 */
export default function Sidebar({ collapsed, onToggleCollapsed, drawerOpen, onCloseDrawer }) {
  useEffect(() => {
    if (!drawerOpen) return undefined
    const onKey = (event) => event.key === 'Escape' && onCloseDrawer()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [drawerOpen, onCloseDrawer])

  return (
    <>
      {/* Desktop */}
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh shrink-0 flex-col bg-sidebar transition-[width] duration-300 ease-elegant lg:flex',
          collapsed ? 'w-20' : 'w-72',
        )}
      >
        <div className={cn('flex h-20 items-center px-6', collapsed && 'px-3')}>
          <Brand collapsed={collapsed} />
        </div>
        <NavList collapsed={collapsed} />
        <div className="border-t border-white/10 p-3">
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm text-ivory/70 hover:bg-sidebar-hover hover:text-white',
              collapsed && 'justify-center px-0',
            )}
          >
            <Icon name={collapsed ? 'chevrons-right' : 'chevrons-left'} size={18} />
            {!collapsed && 'Collapse'}
          </button>
        </div>
      </aside>

      {/* Mobile and tablet drawer */}
      <div className={cn('fixed inset-0 z-50 lg:hidden', !drawerOpen && 'pointer-events-none')} aria-hidden={!drawerOpen}>
        <div
          className={cn(
            'absolute inset-0 bg-charcoal/50 transition-opacity duration-300',
            drawerOpen ? 'opacity-100' : 'opacity-0',
          )}
          onClick={onCloseDrawer}
        />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
          inert={!drawerOpen}
          className={cn(
            'absolute inset-y-0 left-0 flex w-[86vw] max-w-80 flex-col bg-sidebar shadow-2xl transition-transform duration-300 ease-elegant',
            drawerOpen ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <div className="flex h-20 items-center justify-between gap-2 pl-6 pr-3">
            <Brand />
            <button
              type="button"
              onClick={onCloseDrawer}
              aria-label="Close navigation"
              className="inline-flex size-11 items-center justify-center rounded-lg text-ivory/80 hover:bg-sidebar-hover"
            >
              <Icon name="close" />
            </button>
          </div>
          <NavList onNavigate={onCloseDrawer} />
        </aside>
      </div>
    </>
  )
}
