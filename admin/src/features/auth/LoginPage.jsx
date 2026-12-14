import { useState } from 'react'
import { TextField } from '../../components/form/Field'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import { env } from '../../config/env'
import { signIn } from '../../services/session.service'

/** Shown when the Server reports that the user is not signed in. */
export default function LoginPage({ onSignedIn }) {
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const onSubmit = async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const identifier = String(form.get('identifier')).trim()
    const password = String(form.get('password'))
    if (!identifier || !password) return setError('Enter your e-mail, username or mobile number and your password.')
    setSubmitting(true)
    setError(null)
    try {
      await signIn({ identifier, password })
      onSignedIn()
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-ivory p-4">
      <Card className="w-full max-w-sm p-6 sm:p-8">
        <p className="font-serif text-3xl font-semibold text-chocolate">Aditya Constructions</p>
        <p className="mt-1 text-sm text-muted">Sign in to the Admin Portal</p>
        <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
          <TextField label="E-mail, username or mobile" name="identifier" autoComplete="username" required />
          <TextField label="Password" name="password" type="password" autoComplete="current-password" required />
          <Alert>{error}</Alert>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-muted">Forgot your password? Ask your administrator to set a temporary one.</p>
        {env.websiteUrl && (
          <a href={env.websiteUrl} className="mt-3 block text-center text-xs text-muted underline-offset-4 hover:text-chocolate hover:underline">
            Back to website
          </a>
        )}
      </Card>
    </div>
  )
}
