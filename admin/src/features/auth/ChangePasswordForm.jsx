import { useState } from 'react'
import { TextField } from '../../components/form/Field'
import { formErrors } from '../../components/form/formUtils'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import { changePassword } from '../../services/session.service'

/** Current password + new password (twice). Used at first sign-in and from the profile menu. */
export default function ChangePasswordForm({ onDone, onCancel }) {
  const [error, setError] = useState(null)
  const [mismatch, setMismatch] = useState(false)
  const [saving, setSaving] = useState(false)
  const { fields, message } = formErrors(error)

  const submit = async (event) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    if (form.get('newPassword') !== form.get('confirm')) return setMismatch(true)
    setMismatch(false)
    setSaving(true)
    setError(null)
    try {
      await changePassword({ currentPassword: form.get('currentPassword'), newPassword: form.get('newPassword') })
      onDone()
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <fieldset disabled={saving} className="space-y-4">
        <TextField label="Current password" name="currentPassword" type="password" autoComplete="current-password" required error={fields.currentPassword} />
        <TextField label="New password" name="newPassword" type="password" autoComplete="new-password" required error={fields.newPassword} hint="At least 10 characters, with letters and numbers." />
        <TextField label="Repeat new password" name="confirm" type="password" autoComplete="new-password" required error={mismatch ? 'The passwords do not match' : undefined} />
      </fieldset>
      <Alert>{message}</Alert>
      <div className="flex flex-wrap justify-end gap-3">
        {onCancel && (
          <Button variant="outline" onClick={onCancel} disabled={saving}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={saving} className={onCancel ? undefined : 'w-full'}>
          {saving ? 'Saving…' : 'Change password'}
        </Button>
      </div>
    </form>
  )
}
