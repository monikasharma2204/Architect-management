import { useCallback, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ActionMenu from '../../components/ui/ActionMenu'
import AsyncContent from '../../components/ui/AsyncContent'
import Avatar from '../../components/ui/Avatar'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import DataTable from '../../components/ui/DataTable'
import Pagination from '../../components/ui/Pagination'
import SearchInput from '../../components/ui/SearchInput'
import { useToast } from '../../components/ui/toastContext'
import { USER_STATUS, USER_STATUS_FILTERS } from '../../config/access'
import { useAsync } from '../../hooks/useAsync'
import { changeUserStatus, listUsers } from '../../services/users.service'
import { cn } from '../../utils/cn'
import { relativeTime } from '../../utils/date'
import { useSession } from '../auth/sessionContext'
import AccessHeader from './AccessHeader'
import ResetPasswordModal from './ResetPasswordModal'
import UserFormModal from './UserFormModal'
import UserStatusBadge from './UserStatusBadge'

/** What each status action says and needs. */
const STATUS_ACTIONS = {
  approve: { label: 'Approve', icon: 'user-check', permission: 'users.approve', from: ['pending', 'invited'], done: 'approved', message: 'They will be able to sign in straight away.' },
  suspend: { label: 'Suspend', icon: 'pause', permission: 'users.suspend', from: ['active'], done: 'suspended', reason: true, message: 'They are signed out at once and cannot sign in until reactivated.' },
  reactivate: { label: 'Reactivate', icon: 'play', permission: 'users.suspend', from: ['suspended', 'deactivated'], done: 'reactivated', message: 'They will be able to sign in again.' },
  deactivate: { label: 'Deactivate', icon: 'user-x', permission: 'users.deactivate', from: ['pending', 'invited', 'active', 'suspended'], done: 'deactivated', reason: true, danger: true, message: 'The account is closed and signed out. Its history is kept, and it can be reactivated later.' },
}

export default function UsersPage() {
  const { can, user: me } = useSession()
  const { notify } = useToast()
  const [params, setParams] = useSearchParams()
  const query = { search: params.get('search') ?? '', status: params.get('status') ?? '', page: Number(params.get('page')) || 1 }
  const key = `${query.search}|${query.status}|${query.page}`
  const state = useAsync(() => listUsers({ ...query, limit: 20 }), key)

  const [editing, setEditing] = useState(null) // user, or {} for a new one
  const [confirm, setConfirm] = useState(null) // { user, transition }
  const [resetting, setResetting] = useState(null)

  const setQuery = useCallback(
    (changes) =>
      setParams((current) => {
        const next = new URLSearchParams(current)
        for (const [name, value] of Object.entries(changes)) {
          if (value) next.set(name, value)
          else next.delete(name)
        }
        if (!('page' in changes)) next.delete('page')
        return next
      }),
    [setParams],
  )
  const onSearch = useCallback((search) => setQuery({ search }), [setQuery])

  const counts = state.data?.meta?.statusCounts ?? {}
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0)

  const rowActions = (user) => {
    const self = user.id === me.id
    return (
      <ActionMenu
        label={`Actions for ${user.name}`}
        items={[
          can('users.edit') && { label: 'Edit', icon: 'edit', onClick: () => setEditing(user) },
          ...Object.entries(STATUS_ACTIONS).map(([transition, action]) => {
            const allowed = transition === 'reactivate' && user.status === 'deactivated' ? can('users.deactivate') : can(action.permission)
            return !self && allowed && action.from.includes(user.status) && { label: action.label, icon: action.icon, tone: action.danger ? 'danger' : undefined, onClick: () => setConfirm({ user, transition }) }
          }),
          !self && can('users.edit') && user.status !== 'deactivated' && { label: 'Reset password', icon: 'key', onClick: () => setResetting(user) },
        ]}
      />
    )
  }

  const columns = [
    {
      key: 'user',
      header: 'User',
      primary: true,
      render: (u) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={u.name} src={u.avatarUrl} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium text-chocolate">
              {u.name}
              {u.id === me.id && <span className="text-xs font-normal text-muted"> (you)</span>}
            </p>
            <p className="truncate text-xs text-muted">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'login',
      header: 'Username / mobile',
      className: 'hidden lg:table-cell',
      render: (u) => <span className="text-xs text-charcoal">{[u.username, u.phone].filter(Boolean).join(' · ') || '—'}</span>,
    },
    {
      key: 'roles',
      header: 'Roles',
      render: (u) => (
        <span className="flex flex-wrap gap-1">
          {u.roles.map((r) => (
            <Badge key={r.id} tone="bronze">
              {r.name}
            </Badge>
          ))}
          {u.defaultProjectRole && <Badge tone="neutral">{u.defaultProjectRole.name} (projects)</Badge>}
          {!u.roles.length && !u.defaultProjectRole && <span className="text-xs text-muted">No role</span>}
        </span>
      ),
    },
    { key: 'status', header: 'Status', render: (u) => <UserStatusBadge user={u} /> },
    {
      key: 'lastLogin',
      header: 'Last sign-in',
      className: 'hidden xl:table-cell',
      render: (u) => <span className="text-xs text-muted">{u.lastLoginAt ? relativeTime(u.lastLoginAt) : 'Never'}</span>,
    },
  ]

  const action = confirm && STATUS_ACTIONS[confirm.transition]

  return (
    <div className="space-y-6">
      <AccessHeader
        actions={
          can('users.create') && (
            <Button icon="user-plus" onClick={() => setEditing({})}>
              Add user
            </Button>
          )
        }
      />

      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
            {['', ...USER_STATUS_FILTERS].map((status) => (
              <button
                key={status || 'all'}
                type="button"
                aria-pressed={query.status === status}
                onClick={() => setQuery({ status })}
                className={cn(
                  'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors',
                  query.status === status ? 'border-chocolate bg-chocolate text-ivory' : 'border-line-strong bg-white text-chocolate hover:bg-cream/60',
                )}
              >
                {status ? USER_STATUS[status].label : 'All'}
                <span className="opacity-70">{status ? (counts[status] ?? 0) : total}</span>
              </button>
            ))}
          </div>
          <SearchInput value={query.search} onChange={onSearch} placeholder="Search users" className="lg:w-80" />
        </div>

        <div className="mt-4">
          <AsyncContent
            state={{ ...state, data: state.data?.data }}
            empty={{ icon: 'users', title: 'No users found', message: query.search || query.status ? 'Try another search or filter.' : 'Add the first user to get started.' }}
          >
            {(rows) => <DataTable caption="Users" columns={columns} rows={rows} actions={rowActions} onRowClick={can('users.edit') ? setEditing : undefined} />}
          </AsyncContent>
          <Pagination meta={state.data?.meta} onPage={(page) => setQuery({ page: String(page) })} />
        </div>
      </Card>

      <UserFormModal
        user={editing}
        onClose={() => setEditing(null)}
        onSaved={(saved, isNew) => {
          setEditing(null)
          notify(isNew ? `${saved.name} added${saved.status === 'pending' ? ' and waiting for approval' : ''}` : `${saved.name} updated`)
          state.reload()
        }}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        title={action ? `${action.label} ${confirm.user.name}?` : ''}
        message={action?.message}
        confirmLabel={action?.label}
        tone={action?.danger ? 'danger' : 'primary'}
        withReason={action?.reason}
        onClose={() => setConfirm(null)}
        onConfirm={async (reason) => {
          const updated = await changeUserStatus(confirm.user.id, confirm.transition, reason)
          notify(`${updated.name} ${action.done}`)
          state.reload()
        }}
      />

      <ResetPasswordModal
        user={resetting}
        onClose={() => setResetting(null)}
        onDone={(user) => {
          setResetting(null)
          notify(`Temporary password set for ${user.name}`)
          state.reload()
        }}
      />
    </div>
  )
}
