import { useState } from 'react'
import ActionMenu from '../../components/ui/ActionMenu'
import AsyncContent from '../../components/ui/AsyncContent'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import DataTable from '../../components/ui/DataTable'
import { useToast } from '../../components/ui/toastContext'
import { ROLE_SCOPE } from '../../config/access'
import { useAsync } from '../../hooks/useAsync'
import { deleteRole, listRoles } from '../../services/roles.service'
import { useSession } from '../auth/sessionContext'
import AccessHeader from './AccessHeader'
import RoleEditorModal from './RoleEditorModal'

export default function RolesPage() {
  const { can } = useSession()
  const { notify } = useToast()
  const state = useAsync(() => listRoles())
  const [editing, setEditing] = useState(null)
  const [deleting, setDeleting] = useState(null)

  const columns = [
    {
      key: 'name',
      header: 'Role',
      primary: true,
      render: (r) => (
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-medium text-chocolate">
            {r.name}
            {r.isSystem && <Badge>Built-in</Badge>}
          </p>
          {r.description && <p className="text-xs text-muted">{r.description}</p>}
        </div>
      ),
    },
    { key: 'scope', header: 'Applies', render: (r) => <Badge tone={r.scope === 'global' ? 'bronze' : 'info'}>{ROLE_SCOPE[r.scope].label}</Badge> },
    { key: 'permissions', header: 'Permissions', render: (r) => <span className="text-sm">{r.isLocked ? 'All' : r.permissionKeys.length}</span> },
    {
      key: 'people',
      header: 'People',
      render: (r) => <span className="text-sm">{r.scope === 'global' ? r.userCount : `${r.memberCount} on projects`}</span>,
    },
  ]

  return (
    <div className="space-y-6">
      <AccessHeader
        actions={
          can('roles.create') && (
            <Button icon="plus" onClick={() => setEditing({})}>
              New role
            </Button>
          )
        }
      />
      <Card className="p-4 sm:p-5">
        <p className="mb-4 text-xs text-muted">
          Company-wide roles apply everywhere. Project roles apply only on the projects a person is added to, and can be fine-tuned per person on each project.
        </p>
        <AsyncContent state={state}>
          {(rows) => (
            <DataTable
              caption="Roles"
              columns={columns}
              rows={rows}
              onRowClick={setEditing}
              actions={(role) => (
                <ActionMenu
                  label={`Actions for ${role.name}`}
                  items={[
                    { label: can('roles.edit') && !role.isLocked ? 'Edit permissions' : 'View permissions', icon: 'edit', onClick: () => setEditing(role) },
                    can('roles.delete') && !role.isSystem && { label: 'Delete', icon: 'trash', tone: 'danger', onClick: () => setDeleting(role) },
                  ]}
                />
              )}
            />
          )}
        </AsyncContent>
      </Card>

      <RoleEditorModal
        role={editing}
        onClose={() => setEditing(null)}
        onSaved={(role, isNew) => {
          setEditing(null)
          notify(isNew ? `Role ${role.name} created` : `Role ${role.name} saved`)
          state.reload()
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        title={deleting ? `Delete ${deleting.name}?` : ''}
        message="A role can only be deleted when nobody holds it."
        confirmLabel="Delete role"
        tone="danger"
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          await deleteRole(deleting.id)
          notify(`Role ${deleting.name} deleted`)
          state.reload()
        }}
      />
    </div>
  )
}
