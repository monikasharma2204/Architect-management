import { useCallback, useState } from 'react'
import { Outlet } from 'react-router-dom'
import UploadTray from '../features/drawings/UploadTray'
import UploadsProvider from '../features/drawings/UploadsProvider'
import { useLocalStorage } from '../hooks/useLocalStorage'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

export default function AdminLayout() {
  const [collapsed, setCollapsed] = useLocalStorage('admin.sidebarCollapsed', false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  return (
    <UploadsProvider>
      <div className="flex min-h-dvh bg-ivory">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2"
        >
          Skip to content
        </a>
        <Sidebar collapsed={collapsed} onToggleCollapsed={() => setCollapsed((value) => !value)} drawerOpen={drawerOpen} onCloseDrawer={closeDrawer} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar onOpenDrawer={() => setDrawerOpen(true)} />
          <main id="main" className="mx-auto w-full max-w-[1600px] flex-1 px-3 py-5 sm:px-6 sm:py-6 lg:px-8">
            <Outlet />
          </main>
        </div>
        <UploadTray />
      </div>
    </UploadsProvider>
  )
}
