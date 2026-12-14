import { useEffect, useState } from 'react'
import { SelectField, TextField } from '../../components/form/Field'
import { formErrors } from '../../components/form/formUtils'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { SkeletonRows } from '../../components/ui/Skeleton'
import { actionLabel, USER_STATUS } from '../../config/access'
import { useAsync } from '../../hooks/useAsync'
import { addMember, setMemberOverrides, updateMember } from '../../services/projects.service'
import { listPermissionCatalogue } from '../../services/roles.service'
import { listUserOptions } from '../../services/users.service'
import { cn } from '../../utils/cn'

/** Add a person to the project, or change a member's role and designation. */
export function MemberFormModal({ projectId, member, roles, existingUserIds, onClose, onSaved }) {
  return (
    <Modal open={Boolean(member)} title={member?.id ? `${member.user.name}'s role` : 'Add member'} subtitle={member?.id ? member.user.email : 'People see this project and act on it according to their project role.'} onClose={onClose}>
      {member && <MemberForm key={member.id ?? 'new'} projectId={projectId} member={member} roles={roles} existingUserIds={existingUserIds} onClose={onClose} onSaved={onSaved} />}
    </Modal>
  )
}

function MemberForm({ projectId, member, roles, existingUserIds, onClose, onSaved }) {
  const isNew = !member.id
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 300)
    return () => clearTimeout(timer)
  }, [search])
  const options = useAsync(() => (isNew ? listUserOptions(debounced) : []), debounced)

  const [values, setValues] = useState({ userId: '', roleId: member.role?.id ?? '', designation: member.designation ?? '' })
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const { fields, message } = formErrors(error)
  const set = (name) => (event) => setValues((v) => ({ ...v, [name]: event.target.value }))

  const candidates = (options.data ?? []).filter((u) => !existingUserIds.includes(u.id))
  const pickUser = (event) => {
    const user = candidates.find((u) => u.id === event.target.value)
    setValues((v) => ({ ...v, userId: event.target.value, roleId: user?.defaultProjectRole?.id ?? v.roleId, designation: v.designation || user?.designation || '' }))
  }

  const submit = async (event) => {
    event.preventDefault()
    if (isNew && !values.userId) return setError({ message: 'Choose a person to add' })
    setSaving(true)
    setError(null)
    const body = { roleId: values.roleId || null, designation: values.designation || null }
    try {
      onSaved(isNew ? await addMember(projectId, { ...body, userId: values.userId }) : await updateMember(projectId, member.id, body), isNew)
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset disabled={saving} className="space-y-4">
        {isNew && (
          <>
            <TextField label="Find a person" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, e-mail or username" />
            <SelectField
              label="Person"
              required
              value={values.userId}
              onChange={pickUser}
              error={fields.userId}
              placeholder={options.isLoading ? 'Loading…' : candidates.length ? 'Choose…' : 'No matching people'}
              options={candidates.map((u) => ({
                value: u.id,
                label: `${u.name} – ${u.email}${u.status !== 'active' ? ` (${USER_STATUS[u.status]?.label})` : ''}`,
              }))}
            />
          </>
        )}
        <SelectField label="Project role" value={values.roleId} onChange={set('roleId')} error={fields.roleId} placeholder="No project role" options={roles.map((r) => ({ value: r.id, label: r.name }))} hint="Decides what they can do on this project. Fine-tune with Permissions afterwards." />
        <TextField label="Designation on this project" value={values.designation} onChange={set('designation')} error={fields.designation} placeholder="e.g. Site In-charge" />
      </fieldset>
      <Alert>{message}</Alert>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving…' : isNew ? 'Add to project' : 'Save'}
        </Button>
      </div>
    </form>
  )
}

const CHOICES = [
  { value: '', label: 'Role' },
  { value: 'allow', label: 'Allow' },
  { value: 'deny', label: 'Deny' },
]

/** Per-member allow / deny on top of the project role (deny always wins). */
export function MemberPermissionsModal({ projectId, member, roles, onClose, onSaved }) {
  return (
    <Modal open={Boolean(member)} title={member ? `${member.user.name}: permissions on this project` : ''} subtitle="Leave on “Role” to follow the project role. Allow adds a permission; Deny removes it, even if a role grants it." onClose={onClose} size="lg">
      {member && <OverridesForm key={member.id} projectId={projectId} member={member} roles={roles} onClose={onClose} onSaved={onSaved} />}
    </Modal>
  )
}

function OverridesForm({ projectId, member, roles, onClose, onSaved }) {
  const catalogue = useAsync(listPermissionCatalogue)
  const [overrides, setOverrides] = useState(() => Object.fromEntries(member.overrides.map((o) => [o.permissionKey, o.effect])))
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const rolePermissions = new Set(roles.find((r) => r.id === member.role?.id)?.permissionKeys ?? [])

  const submit = async () => {
    setSaving(true)
    setError(null)
    try {
      const list = Object.entries(overrides)
        .filter(([, effect]) => effect)
        .map(([permissionKey, effect]) => ({ permissionKey, effect }))
      onSaved(await setMemberOverrides(projectId, member.id, list))
    } catch (err) {
      setError(err.message)
      setSaving(false)
    }
  }

  if (!catalogue.data) return catalogue.error ? <Alert>{catalogue.error.message}</Alert> : <SkeletonRows rows={4} />
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted">
        Project role: <span className="font-medium text-chocolate">{member.role?.name ?? 'none'}</span>. Company-wide roles also apply.
      </p>
      <div className="divide-y divide-line rounded-xl border border-line">
        {catalogue.data.map((module) => (
          <div key={module.key} className="px-3 py-3 sm:px-4">
            <p className="text-sm font-semibold text-chocolate">{module.name}</p>
            <ul className="mt-2 space-y-2">
              {module.permissions.map((p) => {
                const current = overrides[p.key] ?? ''
                return (
                  <li key={p.key} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm text-charcoal">
                      {actionLabel(p.action)}
                      <span className="ml-2 text-xs text-muted">{rolePermissions.has(p.key) ? 'role allows' : 'role does not allow'}</span>
                    </span>
                    <span role="radiogroup" aria-label={`${module.name}: ${actionLabel(p.action)}`} className="inline-flex rounded-lg border border-line-strong p-0.5">
                      {CHOICES.map((choice) => (
                        <button
                          key={choice.value}
                          type="button"
                          role="radio"
                          aria-checked={current === choice.value}
                          disabled={saving}
                          onClick={() => setOverrides((o) => ({ ...o, [p.key]: choice.value }))}
                          className={cn(
                            'min-h-9 rounded-md px-3 text-xs font-medium',
                            current === choice.value
                              ? choice.value === 'deny'
                                ? 'bg-danger text-white'
                                : choice.value === 'allow'
                                  ? 'bg-success text-white'
                                  : 'bg-chocolate text-ivory'
                              : 'text-chocolate hover:bg-cream/60',
                          )}
                        >
                          {choice.label}
                        </button>
                      ))}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
      <Alert>{error}</Alert>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={submit} disabled={saving}>
          {saving ? 'Saving…' : 'Save permissions'}
        </Button>
      </div>
    </div>
  )
}
