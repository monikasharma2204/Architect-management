import IconButton from '../components/ui/IconButton'
import { useSession } from '../features/auth/sessionContext'
import { useProjectScope } from '../features/projects/projectScopeContext'
import { useLanguage } from '../i18n/languageContext'
import LanguageToggle from '../i18n/LanguageToggle'
import NotificationsMenu from './NotificationsMenu'
import ProfileMenu from './ProfileMenu'
import ProjectSelector from './ProjectSelector'

export default function Topbar({ onOpenDrawer }) {
  const { portal } = useSession()
  const { projects } = useProjectScope()
  const { t } = useLanguage()
  const simple = portal !== 'admin'
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-ivory/90 backdrop-blur supports-[backdrop-filter]:bg-ivory/75">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-2 px-3 sm:h-20 sm:gap-3 sm:px-6 lg:px-8">
        <IconButton icon="menu" label="Open navigation" onClick={onOpenDrawer} className="lg:hidden" />
        <span className="hidden rounded-lg bg-bronze-deep px-4 py-1.5 text-sm font-medium text-white sm:inline-flex">
          {simple ? t('portal.name', { portal: t(`portal.${portal}`) }) : 'Admin Portal'}
        </span>
        <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-3">
          {simple && <LanguageToggle className="max-sm:hidden" />}
          {(!simple || projects.length > 1) && <ProjectSelector compact={simple} />}
          <NotificationsMenu />
          <ProfileMenu />
        </div>
      </div>
    </header>
  )
}
