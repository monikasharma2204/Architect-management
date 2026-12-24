import { useState } from 'react'
import { Link } from 'react-router-dom'
import Modal from '../components/ui/Modal'
import { useToast } from '../components/ui/toastContext'
import ChangePasswordForm from '../features/auth/ChangePasswordForm'
import Avatar from '../components/ui/Avatar'
import Dropdown from '../components/ui/Dropdown'
import Icon from '../components/icons/Icon'
import { env } from '../config/env'
import { PORTAL_LABELS } from '../config/portals'
import { useSession } from '../features/auth/sessionContext'

export default function ProfileMenu() {
  const { user, portal, can, signOut } = useSession()
  // Project roles are per project, so those people see their designation or the portal instead.
  const roleLabel = user.roleLabel ?? user.designation ?? PORTAL_LABELS[portal]
  const { notify } = useToast()
  const [changing, setChanging] = useState(false)

  return (
    <>
    <Dropdown
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={`Account: ${user.name}`}
          className="inline-flex min-h-11 items-center gap-3 rounded-xl px-1.5 text-left hover:bg-cream/70 md:px-2"
        >
          <Avatar name={user.name} src={user.avatarUrl} />
          <span className="hidden leading-tight md:block">
            <span className="block text-sm font-semibold text-chocolate">{user.name}</span>
            {roleLabel && <span className="block text-xs text-muted">{roleLabel}</span>}
          </span>
          <Icon name="chevron-down" size={16} className="hidden text-chocolate md:block" />
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="border-b border-line px-2 pb-3 pt-1">
            <p className="font-medium text-chocolate">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <ul className="pt-1">
            {can('settings.view') && (
              <li>
                <Link to="/settings" onClick={close} className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm hover:bg-ivory">
                  <Icon name="settings" size={18} /> Settings
                </Link>
              </li>
            )}
            {!env.useMocks && (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    close()
                    setChanging(true)
                  }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-sm text-chocolate hover:bg-ivory"
                >
                  <Icon name="key" size={18} /> Change password
                </button>
              </li>
            )}
            <li>
              <button
                type="button"
                disabled={env.useMocks}
                title={env.useMocks ? 'Sign out works when the app is connected to the Server' : undefined}
                onClick={() => {
                  close()
                  signOut()
                }}
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 text-sm text-chocolate hover:bg-ivory disabled:cursor-not-allowed disabled:text-muted disabled:hover:bg-transparent"
              >
                <Icon name="logout" size={18} /> Sign out
              </button>
            </li>
          </ul>
        </div>
      )}
    </Dropdown>
    <Modal open={changing} title="Change password" subtitle="You stay signed in here; other devices are signed out." size="sm" onClose={() => setChanging(false)}>
      <ChangePasswordForm
        onCancel={() => setChanging(false)}
        onDone={() => {
          setChanging(false)
          notify('Password changed')
        }}
      />
    </Modal>
    </>
  )
}
