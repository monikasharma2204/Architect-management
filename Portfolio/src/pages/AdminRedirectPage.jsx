import { useEffect } from 'react'
import Button from '../components/Button.jsx'
import { ADMIN_LOGIN_URL } from '../utils/appUrls.js'
import { usePageTitle } from '../utils/usePageTitle.js'

/**
 * /project-login/admin sends the visitor to the Admin app's sign-in page.
 * The Admin card links there directly; this page covers old links and bookmarks.
 */
export default function AdminRedirectPage() {
  usePageTitle('Admin Login')

  useEffect(() => {
    if (ADMIN_LOGIN_URL) window.location.replace(ADMIN_LOGIN_URL)
  }, [])

  return (
    <section className="section-y">
      <div className="container-site grid min-h-[50vh] content-center justify-items-center gap-4 text-center">
        <p className="eyebrow">Project Login · Admin</p>
        {ADMIN_LOGIN_URL ? (
          <>
            <h1 className="text-title">Opening the Admin sign-in…</h1>
            <p className="text-muted">
              If nothing happens, <a href={ADMIN_LOGIN_URL}>continue to the Admin sign-in page</a>.
            </p>
          </>
        ) : (
          <>
            <h1 className="text-title">Admin sign-in is not available</h1>
            <p className="text-muted">The Admin address has not been set up for this website yet.</p>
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
