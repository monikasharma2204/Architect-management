import EmptyState from '../../components/ui/EmptyState'
import { useSession } from './sessionContext'

/** Route guard: shows a "no access" message instead of the page when the permission is missing. */
export default function RequirePermission({ permission, children }) {
  const { can } = useSession()
  if (can(permission)) return children
  return (
    <div className="py-16">
      <EmptyState
        icon="lock"
        title="You don't have access to this page"
        message="Ask an administrator to grant you access if you need it."
      />
    </div>
  )
}
