import { useState } from 'react'
import Button from './Button.jsx'
import FormField from './FormField.jsx'
import { ADMIN_APP_URL, signInToAdmin } from '../utils/adminAuth.js'
import { validateAdminLogin } from '../utils/validation.js'

const EMPTY_FORM = { identifier: '', password: '' }

/** Real sign-in for administrators. On success the browser opens the Admin app. */
export default function AdminLoginForm() {
  const [values, setValues] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const updateField = (event) => {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }))
    setServerError('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = validateAdminLogin(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setIsSubmitting(true)
    setServerError('')
    try {
      await signInToAdmin(values)
      window.location.assign(ADMIN_APP_URL)
    } catch (error) {
      setServerError(error.message)
      setValues((current) => ({ ...current, password: '' }))
      setIsSubmitting(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="mt-10 grid gap-6">
      <FormField
        label="Email, username or mobile"
        name="identifier"
        autoComplete="username"
        placeholder="name@example.com"
        value={values.identifier}
        onChange={updateField}
        error={errors.identifier}
        required
      />
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        value={values.password}
        onChange={updateField}
        error={errors.password}
        required
      />

      <Button type="submit" className="mt-2 w-full" disabled={isSubmitting}>
        {isSubmitting ? 'Signing in…' : 'Login'}
      </Button>

      <p role="alert" className="min-h-6 text-sm text-[#9b3b2a]">
        {serverError}
      </p>
      <p className="text-sm text-muted">Forgot your password? Ask your Principal Admin to set a temporary one.</p>
    </form>
  )
}
