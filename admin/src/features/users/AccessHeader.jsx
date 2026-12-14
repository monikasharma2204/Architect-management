import Tabs from '../../components/ui/Tabs'
import PageHeader from '../../layouts/PageHeader'
import { useSession } from '../auth/sessionContext'

/** Title and tabs shared by the Users, Roles and Audit log pages. */
export default function AccessHeader({ actions }) {
  const { can } = useSession()
  const tabs = [
    can('users.view') && { to: '/users', label: 'Users', end: true },
    can('roles.view') && { to: '/users/roles', label: 'Roles & permissions' },
    can('audit.view') && { to: '/users/audit', label: 'Audit log' },
  ].filter(Boolean)

  return (
    <div className="space-y-4">
      <PageHeader title="Users & Access" subtitle="Accounts, roles, permissions and the audit trail." actions={actions} />
      {tabs.length > 1 && <Tabs tabs={tabs} label="Users and access sections" />}
    </div>
  )
}
