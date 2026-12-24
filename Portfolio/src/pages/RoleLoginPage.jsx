import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import Button from '../components/Button.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import { findProjectLoginRole } from '../data/navigation.js'
import { usePageTitle } from '../utils/usePageTitle.js'

/**
 * /project-login/:roleId sends the visitor to that role's sign-in page in the management app.
 * The role cards link there directly; this page covers old links and bookmarks.
 */
export default function RoleLoginPage() {
  const { roleId } = useParams()
  const role = findProjectLoginRole(roleId)
  usePageTitle(role ? `${role.label} Login` : 'Page not found')

  useEffect(() => {
    if (role?.href) window.location.replace(role.href)
  }, [role])

  if (!role) return <NotFoundPage />

  return (
    <section className="section-y">
      <div className="container-site grid min-h-[50vh] content-center justify-items-center gap-4 text-center">
        <p className="eyebrow">Project Login · {role.label}</p>
        {role.href ? (
          <>
            <h1 className="text-title">Opening the {role.label} sign-in…</h1>
            <p className="text-muted">
              If nothing happens, <a href={role.href}>continue to the {role.label} sign-in page</a>.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-title">{role.label} sign-in is not available</h1>
            <p className="text-muted">The sign-in address has not been set up for this website yet.</p>
            <div className="mt-4">
              <Button to="/project-login" variant="outline">
                Back to Project Login
              </Button>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
