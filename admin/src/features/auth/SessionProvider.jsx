import { useEffect, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAsync } from '../../hooks/useAsync'
import { getSession, signOut } from '../../services/session.service'
import FullPageState from './FullPageState'
import Card from '../../components/ui/Card'
import ChangePasswordForm from './ChangePasswordForm'
import LoginPage from './LoginPage'
import { SessionContext } from './sessionContext'

/**
 * Loads GET /me once and exposes permission checks to the whole app.
 * The checks only hide UI; the Server enforces the same permissions on every request.
 */
export default function SessionProvider({ children }) {
  const session = useAsync(getSession)
  const { data, reload } = session
  const { pathname } = useLocation()
  const navigate = useNavigate()

  // /login is the sign-in address the website links to. Once signed in, go to the dashboard.
  const onLoginPath = pathname.replace(/\/+$/, '') === '/login'
  useEffect(() => {
    if (data && onLoginPath) navigate('/', { replace: true })
  }, [data, onLoginPath, navigate])

  const value = useMemo(() => {
    if (!data) return null
    const { user, permissions = [], projectPermissions = {}, projectDenied = {}, enabledModules } = data
    const global = new Set(permissions)
    const enabled = enabledModules ? new Set(enabledModules) : null

    /**
     * can(permission, projectId):
     * - with a project: global grant (unless denied on that project) or a grant on that project
     * - without a project: global grant, or a grant on at least one project (so the module shows
     *   in the sidebar; the Server limits the data to those projects)
     */
    const can = (permission, projectId) => {
      if (!permission) return true
      if (projectId && projectId !== 'all') {
        if (projectDenied[projectId]?.includes(permission)) return false
        return global.has(permission) || Boolean(projectPermissions[projectId]?.includes(permission))
      }
      return global.has(permission) || Object.values(projectPermissions).some((keys) => keys.includes(permission))
    }

    return {
      user,
      can,
      canAny: (list) => list.some((permission) => can(permission)),
      isModuleEnabled: (key) => !enabled || enabled.has(key),
      signOut: async () => {
        await signOut()
        reload()
      },
    }
  }, [data, reload])

  if ((session.isLoading && !session.data) || (data && onLoginPath)) return <FullPageState loading />
  if (session.error?.status === 401) return <LoginPage onSignedIn={session.reload} />
  if (session.error) return <FullPageState error={session.error} onRetry={session.reload} />
  if (data.user.mustChangePassword) return <FirstPasswordPage user={data.user} onDone={reload} onSignOut={value.signOut} />

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

/** Accounts created with a temporary password must set their own before using the app. */
function FirstPasswordPage({ user, onDone, onSignOut }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-ivory p-4">
      <Card className="w-full max-w-sm p-6 sm:p-8">
        <p className="font-serif text-3xl font-semibold text-chocolate">Set your password</p>
        <p className="mt-1 text-sm text-muted">
          Welcome, {user.name}. You signed in with a temporary password. Choose your own to continue.
        </p>
        <div className="mt-6">
          <ChangePasswordForm onDone={onDone} />
        </div>
        <button type="button" onClick={onSignOut} className="mt-4 w-full text-center text-xs text-muted hover:text-chocolate">
          Sign out
        </button>
      </Card>
    </div>
  )
}
