import { useState } from 'react'
import { TextAreaField } from '../../components/form/Field'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { approveRevision, rejectRevision, withdrawRevision } from '../../services/drawings.service'

const MIN_REJECT = 10

/**
 * Approve, reject and withdraw, each explaining in plain words what will happen.
 * `item`: a review row ({ id, revisionLabel, document: { docNumber, title, currentGfcRevision } }).
 */
export function DecisionDialog({ mode, item, onClose, onDone }) {
  const open = Boolean(item && mode)
  const titles = { approve: 'Approve this drawing?', reject: 'Request changes?', withdraw: 'Withdraw this upload?' }
  return (
    <Modal open={open} title={open ? titles[mode] : ''} size="sm" onClose={onClose}>
      {open && <DecisionForm key={`${mode}-${item.id}`} mode={mode} item={item} onClose={onClose} onDone={onDone} />}
    </Modal>
  )
}

function DecisionForm({ mode, item, onClose, onDone }) {
  const [comment, setComment] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const name = `${item.document.docNumber} – ${item.document.title}, ${item.revisionLabel}`
  const previous = item.document.currentGfcRevision?.revisionLabel
  const tooShort = mode === 'reject' && comment.trim().length < MIN_REJECT

  const submit = async (event) => {
    event.preventDefault()
    if (tooShort) return setError(`Please explain what needs to change (at least ${MIN_REJECT} characters).`)
    setBusy(true)
    setError(null)
    try {
      const result =
        mode === 'approve' ? await approveRevision(item.id, comment.trim() || undefined) : mode === 'reject' ? await rejectRevision(item.id, comment.trim()) : await withdrawRevision(item.id)
      onDone(result)
    } catch (err) {
      setError(err.message)
      setBusy(false)
      if (err.code === 'ALREADY_DECIDED') onDone(null)
    }
    return undefined
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm font-medium text-chocolate">{name}</p>
      {mode === 'approve' && (
        <p className="text-sm text-charcoal">
          It becomes the current GFC drawing straight away{previous ? ` and replaces ${previous}` : ''}. The site team will be able to see and download it.
        </p>
      )}
      {mode === 'reject' && <p className="text-sm text-charcoal">The person who uploaded it will see your comment and can upload a corrected version.</p>}
      {mode === 'withdraw' && <p className="text-sm text-charcoal">It is taken out of the review queue. You can upload a new version afterwards.</p>}

      {mode !== 'withdraw' && (
        <TextAreaField
          label={mode === 'reject' ? 'What needs to change?' : 'Comment (optional)'}
          hint={mode === 'reject' ? `Required. At least ${MIN_REJECT} characters.` : undefined}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          required={mode === 'reject'}
          maxLength={2000}
          rows={4}
        />
      )}
      <Alert>{error}</Alert>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant={mode === 'approve' ? 'primary' : 'danger'} icon={mode === 'approve' ? 'check-circle' : mode === 'reject' ? 'file-x' : 'close'} disabled={busy}>
          {busy ? 'Saving…' : mode === 'approve' ? 'Approve as GFC' : mode === 'reject' ? 'Request changes' : 'Withdraw'}
        </Button>
      </div>
    </form>
  )
}
