import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAsync } from '../../hooks/useAsync'
import { getSession, signOut } from '../../services/session.service'
import FullPageState from './FullPageState'
import Card from '../../components/ui/Card'
import { PORTAL_LABELS, getPortal, portalFromPath } from '../../config/portals'
import { useLanguage } from '../../i18n/languageContext'
import Button from '../../components/ui/Button'
import AlreadySignedIn from './AlreadySignedIn'
import ChangePasswordForm from './ChangePasswordForm'
import LoginShell from './LoginShell'
import LoginPage from './LoginPage'
import { SessionContext } from './sessionContext'

/**
 * Loads GET /me once and exposes permission checks to the whole app.
 * The checks only hide UI; the Server enforces the same permissions on every request.
 */
export default function SessionProvider({ children }) {
  const session = useAsync(getSession)
  const { reload } = session
  // After signing in, never show the previous person's session while the new one loads.
  const [signingIn, setSigningIn] = useState(false)
  const data = signingIn && session.isLoading ? undefined : session.data
  const { pathname } = useLocation()
  const navigate = useNavigate()

  // /login/<portal> are the sign-in addresses the website links to. Once signed in there, go to the dashboard;
  // someone signed in to another portal is asked first (shared computers).
  const loginPortal = portalFromPath(pathname)
  const isPlainLogin = pathname.replace(/\/+$/, '') === '/login'
  const portal = data ? (data.portal === undefined ? 'admin' : data.portal) : null // undefined: sample data
  const leaveLogin = Boolean(data && loginPortal && (isPlainLogin || loginPortal.key === portal))
  useEffect(() => {
    if (leaveLogin) navigate('/', { replace: true })
  }, [leaveLogin, navigate])
  useEffect(() => {
    if (portal) document.title = `${PORTAL_LABELS[portal]} | Aditya Constructions`
  }, [portal])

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
      portal, // which of the five portals is open; what it may do comes from the permissions
      attendance: data.attendance ?? { eligible: false },
      can,
      canGlobally: (permission) => global.has(permission),
      canAny: (list) => list.some((permission) => can(permission)),
      isModuleEnabled: (key) => !enabled || enabled.has(key),
      signOut: async (to) => {
        await signOut()
        // A full page load, so nothing of this person's data stays in memory (shared computers).
        window.location.replace(`/login/${getPortal(to ?? portal).slug}`)
      },
    }
  }, [data, portal])

  if ((session.isLoading && !data) || leaveLogin) return <FullPageState loading />
  if (session.error?.status === 401) {
    const onSignedIn = () => {
      setSigningIn(true)
      reload()
    }
    return <LoginPage onSignedIn={onSignedIn} />
  }
  if (session.error) return <FullPageState error={session.error} onRetry={session.reload} />
  if (data.user.mustChangePassword) return <FirstPasswordPage user={data.user} onDone={reload} onSignOut={() => value.signOut()} />
  if (loginPortal) {
    return (
      <AlreadySignedIn
        target={loginPortal}
        current={portal ?? loginPortal.key}
        user={data.user}
        onContinue={() => navigate('/', { replace: true })}
        onSwitch={() => value.signOut(loginPortal.key)}
      />
    )
  }
  if (!portal) return <NoProjectPage onSignOut={() => value.signOut()} />

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

/** Signed in, but on no project and without a company-wide role: nothing to show yet. */
function NoProjectPage({ onSignOut }) {
  const { t } = useLanguage()
  return (
    <LoginShell portal={getPortal('site_team')}>
      <h1 className="text-4xl leading-tight">{t('noProject.title')}</h1>
      <p className="mt-3 text-lg text-muted">{t('noProject.text')}</p>
      <Button variant="outline" icon="logout" className="mt-7 min-h-13! w-full text-base!" onClick={onSignOut}>
        {t('common.signOut')}
      </Button>
    </LoginShell>
  )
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
