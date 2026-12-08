import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import BrandName from '../components/BrandName.jsx'
import Button from '../components/Button.jsx'
import FormField from '../components/FormField.jsx'
import NotFoundPage from './NotFoundPage.jsx'
import { findProjectLoginRole } from '../data/navigation.js'
import { getProjectCover } from '../utils/images.js'
import { usePageTitle } from '../utils/usePageTitle.js'
import { validateLogin } from '../utils/validation.js'

const EMPTY_FORM = { email: '', mobile: '', username: '' }

/**
 * Login screen shared by every Project Login role (/project-login/:roleId).
 * Frontend only: nothing is sent and there is no redirect.
 */
export default function RoleLoginPage() {
  const { roleId } = useParams()
  const role = findProjectLoginRole(roleId)
  usePageTitle(role ? `${role.label} Login` : 'Page not found')
  const [values, setValues] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [submitted, setSubmitted] = useState(false)

  const updateField = (event) => {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }))
    setSubmitted(false)
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const nextErrors = validateLogin(values)
    setErrors(nextErrors)
    setSubmitted(Object.keys(nextErrors).length === 0)
  }

  if (!role) return <NotFoundPage />

  const panelImage = getProjectCover(role.imageProject, role.imageIndex)

  return (
    <section className="grid min-h-[calc(100svh-4.75rem)] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-chocolate lg:block">
        <img src={panelImage} alt="" className="absolute inset-0 size-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-chocolate/45" />
        <div className="relative flex h-full flex-col justify-end p-12 text-white">
          <p className="eyebrow text-cream">Project Login</p>
          <p className="mt-4 text-display text-white">
            <BrandName accentClassName="text-cream" />
          </p>
          <p className="mt-4 max-w-sm text-cream">Access for project teams working on Aditya Constructions sites.</p>
        </div>
      </div>

      <div className="flex items-center justify-center px-[clamp(1.25rem,0.75rem+2.5vw,3rem)] py-16">
        <div className="w-full max-w-md">
          <Link
            to="/project-login"
            className="mb-10 inline-block text-xs font-semibold uppercase tracking-[0.16em] text-bronze-deep no-underline hover:text-chocolate"
          >
            ← All roles
          </Link>

          <p className="eyebrow">Project Login · {role.label}</p>
          <h1 className="mt-3 text-title">{role.label} Login</h1>
          <span aria-hidden="true" className="mt-6 block h-px w-14 bg-bronze" />
          <p className="mt-6 text-muted">Enter your details to sign in.</p>

          <form noValidate onSubmit={handleSubmit} className="mt-10 grid gap-6">
            <FormField
              label="Email address"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="name@example.com"
              value={values.email}
              onChange={updateField}
              error={errors.email}
            />
            <FormField
              label="Mobile number"
              name="mobile"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="98280 00000"
              value={values.mobile}
              onChange={updateField}
              error={errors.mobile}
            />
            <FormField
              label="Username"
              name="username"
              autoComplete="username"
              placeholder="Your username"
              value={values.username}
              onChange={updateField}
              error={errors.username}
            />

            <Button type="submit" className="mt-2 w-full">
              Login
            </Button>

            <p role="status" className="min-h-6 text-sm text-muted">
              {submitted && 'Details look good. Sign-in is not connected yet, so nothing was sent.'}
            </p>
          </form>
        </div>
      </div>
    </section>
  )
}
