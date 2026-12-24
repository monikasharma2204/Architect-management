import { useSession } from '../auth/sessionContext'
import DashboardPage from '../dashboard/DashboardPage'
import PortalDashboard from './PortalDashboard'

/** The Admin dashboard belongs to the Admin portal only; every other portal has its own simple home page. */
export default function HomePage() {
  const { portal } = useSession()
  return portal === 'admin' ? <DashboardPage /> : <PortalDashboard />
}
