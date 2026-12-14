import { useState } from 'react'
import { TextAreaField } from '../form/Field'
import Button from './Button'
import Modal from './Modal'

/**
 * Confirmation for an action, with an optional reason field.
 * `onConfirm(reason)` may throw; its message is shown in the dialog.
 */
export default function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', tone = 'primary', withReason, reasonLabel = 'Reason (optional)', onConfirm, onClose }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const close = () => {
    if (busy) return
    setReason('')
    setError(null)
    onClose()
  }

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await onConfirm(reason.trim() || undefined)
      setReason('')
      setBusy(false)
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title={title}
      size="sm"
      onClose={close}
      footer={
        <>
          <Button variant="outline" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button variant={tone === 'danger' ? 'danger' : 'primary'} onClick={confirm} disabled={busy}>
            {busy ? 'Please wait…' : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {message && <p className="text-sm text-charcoal">{message}</p>}
        {withReason && <TextAreaField label={reasonLabel} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />}
        {error && (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}
      </div>
    </Modal>
  )
}
