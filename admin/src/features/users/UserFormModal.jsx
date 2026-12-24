import { useState } from 'react'
import { Checkbox, SelectField, TextField } from '../../components/form/Field'
import { formErrors } from '../../components/form/formUtils'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { generateTempPassword, PROJECT_STATUS } from '../../config/access'
import { useAsync } from '../../hooks/useAsync'
import { listRoles } from '../../services/roles.service'
import { createUser, getUser, setUserRoles, updateUser } from '../../services/users.service'
import { useSession } from '../auth/sessionContext'

const PROTECTED = ['principal_admin', 'admin']

/** Create or edit a user. `user` is null (closed), {} (new) or a user from the list. */
export default function UserFormModal({ user, onClose, onSaved }) {
  const open = Boolean(user)
  // Remount the form for each user so its fields start fresh.
  return (
    <Modal open={open} title={user?.id ? `Edit ${user.name}` : 'Add user'} subtitle={user?.id ? user.email : 'The user signs in with a temporary password and must change it.'} onClose={onClose} size="lg">
      {open && <UserForm key={user.id ?? 'new'} user={user} onClose={onClose} onSaved={onSaved} />}
    </Modal>
  )
}

function UserForm({ user, onClose, onSaved }) {
  const isNew = !user.id
  const { can, user: me } = useSession()
  const roles = useAsync(() => listRoles())
  const details = useAsync(() => (isNew ? null : getUser(user.id)), user.id)

  const [values, setValues] = useState(() => ({
    name: user.name ?? '',
    email: user.email ?? '',
    username: user.username ?? '',
    phone: user.phone ?? '',
    designation: user.designation ?? '',
    password: isNew ? generateTempPassword() : '',
    roleIds: user.roles?.map((r) => r.id) ?? [],
    defaultProjectRoleId: user.defaultProjectRole?.id ?? '',
    attendance: user.attendanceEnabled == null ? '' : user.attendanceEnabled ? 'on' : 'off',
    activate: false,
  }))
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const { fields, message } = formErrors(error)

  const set = (name) => (event) => setValues((v) => ({ ...v, [name]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }))
  const toggleRole = (id) => setValues((v) => ({ ...v, roleIds: v.roleIds.includes(id) ? v.roleIds.filter((r) => r !== id) : [...v.roleIds, id] }))

  const globalRoles = (roles.data ?? []).filter((r) => r.scope === 'global')
  const projectRoles = (roles.data ?? []).filter((r) => r.scope === 'project')
  const targetIsProtected = user.roles?.some((r) => PROTECTED.includes(r.key))
  const lockedForMe = !isNew && targetIsProtected && !me.isPrincipalAdmin

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    const profile = {
      name: values.name,
      email: values.email,
      username: values.username || null,
      phone: values.phone || null,
      designation: values.designation || null,
      defaultProjectRoleId: values.defaultProjectRoleId || null,
      attendanceEnabled: values.attendance ? values.attendance === 'on' : null,
    }
    try {
      let saved
      if (isNew) {
        saved = await createUser({ ...profile, password: values.password, roleIds: values.roleIds, activate: values.activate })
      } else {
        saved = await updateUser(user.id, profile)
        const before = user.roles.map((r) => r.id).sort().join()
        if (before !== [...values.roleIds].sort().join()) saved = await setUserRoles(user.id, values.roleIds)
      }
      onSaved(saved, isNew)
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {lockedForMe && <Alert tone="info">Only a Principal Admin can change Admin and Principal Admin accounts.</Alert>}
      <fieldset disabled={lockedForMe || saving} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Full name" required value={values.name} onChange={set('name')} error={fields.name} autoComplete="off" />
          <TextField label="E-mail" type="email" required value={values.email} onChange={set('email')} error={fields.email} autoComplete="off" hint={!isNew ? 'Changing it signs the user out.' : undefined} />
          <TextField label="Username" value={values.username} onChange={set('username')} error={fields.username} hint="Optional. Can be used to sign in." autoComplete="off" />
          <TextField label="Mobile number" type="tel" value={values.phone} onChange={set('phone')} error={fields.phone} hint="Optional. Can be used to sign in." autoComplete="off" />
          <TextField label="Designation" value={values.designation} onChange={set('designation')} error={fields.designation} placeholder="e.g. Site Engineer" />
          <SelectField
            label="Default project role"
            value={values.defaultProjectRoleId}
            onChange={set('defaultProjectRoleId')}
            error={fields.defaultProjectRoleId}
            placeholder="None"
            options={projectRoles.map((r) => ({ value: r.id, label: r.name }))}
            hint="Used when the user is added to a project."
          />
          <SelectField
            label="Marks own attendance"
            value={values.attendance}
            onChange={set('attendance')}
            error={fields.attendanceEnabled}
            options={[
              { value: '', label: 'As set on the project role' },
              { value: 'on', label: 'Yes' },
              { value: 'off', label: 'No' },
            ]}
            hint="Shows Check In and Check Out on their dashboard. They must be on a project."
          />
        </div>

        {isNew && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <TextField
              label="Temporary password"
              required
              value={values.password}
              onChange={set('password')}
              error={fields.password}
              className="flex-1"
              inputClassName="font-mono"
              hint="At least 10 characters with letters and numbers. Share it privately; the user must change it at first sign-in."
              autoComplete="new-password"
            />
            <Button variant="outline" icon="refresh" className="sm:mb-5" onClick={() => setValues((v) => ({ ...v, password: generateTempPassword() }))}>
              Generate
            </Button>
          </div>
        )}

        <div>
          <p className="text-sm font-medium text-chocolate">Company-wide roles</p>
          <p className="text-xs text-muted">Give these only to people who work across all projects. Project access is set on each project.</p>
          <div className="mt-2 grid gap-x-4 sm:grid-cols-2">
            {roles.isLoading && !roles.data && <p className="text-xs text-muted">Loading roles…</p>}
            {globalRoles.map((role) => {
              const disabled = role.isProtected && !me.isPrincipalAdmin
              return (
                <Checkbox
                  key={role.id}
                  label={role.name}
                  description={disabled ? 'Only a Principal Admin can assign this role' : role.description}
                  checked={values.roleIds.includes(role.id)}
                  disabled={disabled}
                  onChange={() => toggleRole(role.id)}
                />
              )
            })}
          </div>
        </div>

        {isNew && can('users.approve') && (
          <Checkbox
            label="Activate now"
            description="Leave unticked to send the account for approval first."
            checked={values.activate}
            onChange={set('activate')}
          />
        )}
      </fieldset>

      {!isNew && details.data?.memberships && (
        <div>
          <p className="text-sm font-medium text-chocolate">Projects</p>
          {details.data.memberships.length ? (
            <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
              {details.data.memberships.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="font-medium text-chocolate">{m.project.name}</span> <span className="text-xs text-muted">{m.project.code}</span>
                  </span>
                  <span className="flex gap-1">
                    {m.role && <Badge tone="bronze">{m.role.name}</Badge>}
                    {m.project.archivedAt ? <Badge>Archived</Badge> : <Badge tone={PROJECT_STATUS[m.project.status]?.tone}>{PROJECT_STATUS[m.project.status]?.label}</Badge>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-muted">Not on any project yet. Add them from the project's Members tab.</p>
          )}
        </div>
      )}

      <Alert>{message}</Alert>

      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving || lockedForMe}>
          {saving ? 'Saving…' : isNew ? 'Add user' : 'Save changes'}
        </Button>
      </div>
    </form>
  )
}
