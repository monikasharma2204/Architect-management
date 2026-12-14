import IconButton from '../components/ui/IconButton'
import NotificationsMenu from './NotificationsMenu'
import ProfileMenu from './ProfileMenu'
import ProjectSelector from './ProjectSelector'

export default function Topbar({ onOpenDrawer }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-ivory/90 backdrop-blur supports-[backdrop-filter]:bg-ivory/75">
      <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-2 px-3 sm:h-20 sm:gap-3 sm:px-6 lg:px-8">
        <IconButton icon="menu" label="Open navigation" onClick={onOpenDrawer} className="lg:hidden" />
        <span className="hidden rounded-lg bg-bronze-deep px-4 py-1.5 text-sm font-medium text-white sm:inline-flex">
          Admin Portal
        </span>
        <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-3">
          <ProjectSelector />
          <NotificationsMenu />
          <ProfileMenu />
        </div>
      </div>
    </header>
  )
}
