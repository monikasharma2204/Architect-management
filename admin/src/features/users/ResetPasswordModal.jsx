import { useState } from 'react'
import { TextField } from '../../components/form/Field'
import { formErrors } from '../../components/form/formUtils'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { generateTempPassword } from '../../config/access'
import { resetUserPassword } from '../../services/users.service'

/** Sets a temporary password for another user. It also unlocks the account and signs them out. */
export default function ResetPasswordModal({ user, onClose, onDone }) {
  return (
    <Modal open={Boolean(user)} title="Reset password" subtitle={user ? `${user.name} · ${user.email}` : ''} onClose={onClose} size="sm">
      {user && <ResetForm key={user.id} user={user} onClose={onClose} onDone={onDone} />}
    </Modal>
  )
}

function ResetForm({ user, onClose, onDone }) {
  const [password, setPassword] = useState(generateTempPassword)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const { fields, message } = formErrors(error)

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      onDone(await resetUserPassword(user.id, password))
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm text-charcoal">The user is signed out everywhere and must choose a new password when they next sign in. Copy the password before saving and share it privately.</p>
      <TextField label="Temporary password" value={password} onChange={(e) => setPassword(e.target.value)} error={fields.password} inputClassName="font-mono" autoComplete="new-password" />
      <Alert>{message}</Alert>
      <div className="flex flex-wrap justify-end gap-3">
        <Button variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving ? 'Saving…' : 'Set password'}
        </Button>
      </div>
    </form>
  )
}
