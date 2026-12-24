import { useState } from 'react'
import { SelectField, TextField } from '../../components/form/Field'
import { formErrors } from '../../components/form/formUtils'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { SkeletonRows } from '../../components/ui/Skeleton'
import { ROLE_SCOPE } from '../../config/access'
import { PORTAL_LABELS } from '../../config/portals'
import { useAsync } from '../../hooks/useAsync'
import { createRole, listPermissionCatalogue, setRolePermissions, updateRole } from '../../services/roles.service'
import { useSession } from '../auth/sessionContext'
import PermissionMatrix from './PermissionMatrix'

/** Create a role, or edit a role's name, description and permissions. `role` is null, {} or a role. */
export default function RoleEditorModal({ role, onClose, onSaved }) {
  return (
    <Modal open={Boolean(role)} title={role?.id ? role.name : 'New role'} subtitle={role?.id ? ROLE_SCOPE[role.scope].label : 'Choose what people with this role can do.'} onClose={onClose} size="lg">
      {role && <RoleForm key={role.id ?? 'new'} role={role} onClose={onClose} onSaved={onSaved} />}
    </Modal>
  )
}

function RoleForm({ role, onClose, onSaved }) {
  const isNew = !role.id
  const { can, user: me } = useSession()
  const catalogue = useAsync(listPermissionCatalogue)
  const [values, setValues] = useState({ name: role.name ?? '', description: role.description ?? '', scope: role.scope ?? 'project', portal: role.portal ?? 'site_team' })
  const [permissions, setPermissions] = useState(() => new Set(role.permissionKeys ?? []))
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const { fields, message } = formErrors(error)

  const locked = role.isLocked || (role.isProtected && !me.isPrincipalAdmin) || (!isNew && !can('roles.edit'))
  const set = (name) => (event) => setValues((v) => ({ ...v, [name]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      let saved
      if (isNew) {
        saved = await createRole({ ...values, description: values.description || null, permissionKeys: [...permissions] })
      } else {
        const changes = {}
        if (!role.isSystem && values.name !== role.name) changes.name = values.name
        if (values.description !== (role.description ?? '')) changes.description = values.description || null
        if (values.portal !== role.portal) changes.portal = values.portal
        if (Object.keys(changes).length) saved = await updateRole(role.id, changes)
        if ([...permissions].sort().join() !== [...role.permissionKeys].sort().join()) saved = await setRolePermissions(role.id, [...permissions])
      }
      onSaved(saved ?? role, isNew)
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {role.isLocked && <Alert tone="info">Principal Admin always has every permission. It cannot be changed.</Alert>}
      {!role.isLocked && locked && <Alert tone="info">Only a Principal Admin can change this role.</Alert>}
      {role.key && !role.isProtected && (
        <Alert tone="info">This built-in role starts with a suggested set of permissions. Adjust it to match the agreed access rules.</Alert>
      )}

      <fieldset disabled={locked || saving} className="grid gap-4 sm:grid-cols-2">
        <TextField label="Name" required value={values.name} onChange={set('name')} error={fields.name} disabled={role.isSystem || locked} hint={role.isSystem ? 'Built-in roles keep their name.' : undefined} />
        {isNew ? (
          <SelectField
            label="Applies"
            value={values.scope}
            onChange={(event) => setValues((v) => ({ ...v, scope: event.target.value, portal: event.target.value === 'global' ? 'admin' : 'site_team' }))}
            options={Object.entries(ROLE_SCOPE).map(([value, s]) => ({ value, label: s.label }))}
            hint={ROLE_SCOPE[values.scope].hint}
          />
        ) : (
          <TextField label="Applies" value={ROLE_SCOPE[role.scope].label} disabled hint={ROLE_SCOPE[role.scope].hint} />
        )}
        <SelectField
          label="Login portal"
          value={values.portal}
          onChange={set('portal')}
          error={fields.portal}
          disabled={role.isSystem || locked}
          options={Object.entries(PORTAL_LABELS).map(([value, label]) => ({ value, label }))}
          hint={role.isSystem ? 'Built-in roles keep their login.' : 'Which login and home page people with this role use. Permissions below decide what they can do.'}
        />
        <TextField label="Description" value={values.description} onChange={set('description')} error={fields.description} className="sm:col-span-2" />
      </fieldset>

      <div>
        <p className="text-sm font-medium text-chocolate">
          Permissions <span className="font-normal text-muted">({permissions.size} selected)</span>
        </p>
        <div className="mt-2">
          {catalogue.data ? (
            <PermissionMatrix catalogue={catalogue.data} value={permissions} onChange={setPermissions} disabled={locked || saving} />
          ) : catalogue.error ? (
            <Alert>{catalogue.error.message}</Alert>
          ) : (
            <SkeletonRows rows={4} />
          )}
        </div>
      </div>

      <Alert>{message}</Alert>

      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={saving}>
          {locked ? 'Close' : 'Cancel'}
        </Button>
        {!locked && (
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : isNew ? 'Create role' : 'Save changes'}
          </Button>
        )}
      </div>
    </form>
  )
}
