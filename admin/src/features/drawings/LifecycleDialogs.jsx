import { useState } from 'react'
import { TextAreaField, TextField, Checkbox } from '../../components/form/Field'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import Modal from '../../components/ui/Modal'
import { archiveDocument, recoverDocument, restoreDocument, trashDocument } from '../../services/drawings.service'
import { formatDate } from '../../utils/date'

const nameOf = (doc) => [doc.docNumber, doc.title].filter(Boolean).join(' – ')
const noun = (doc) => (doc.kind === 'document' ? 'document' : 'drawing')

/**
 * Archive, restore, Move to Trash and recover, with the confirmations the Server asks for.
 * `action`: { type: 'archive' | 'restore' | 'trash' | 'recover', doc } or null.
 * `onDone(message)` runs after success.
 */
export default function LifecycleDialogs({ action, onClose, onDone }) {
  const doc = action?.doc
  return (
    <>
      <Modal open={action?.type === 'archive'} title={doc ? `Archive ${noun(doc)}?` : ''} size="sm" onClose={onClose}>
        {action?.type === 'archive' && <ArchiveForm key={doc.id} doc={doc} onClose={onClose} onDone={onDone} />}
      </Modal>
      <Modal open={action?.type === 'trash'} title="Move to Trash?" size="sm" onClose={onClose}>
        {action?.type === 'trash' && <TrashForm key={doc.id} doc={doc} onClose={onClose} onDone={onDone} />}
      </Modal>
      <ConfirmDialog
        open={action?.type === 'restore'}
        title={doc ? `Restore ${noun(doc)}?` : ''}
        message={doc ? `${nameOf(doc)} will be active again and visible to the project team as before.` : ''}
        confirmLabel="Restore"
        onConfirm={async () => {
          await restoreDocument(doc.id)
          onDone(`${nameOf(doc)} restored.`)
        }}
        onClose={onClose}
      />
      <ConfirmDialog
        open={action?.type === 'recover'}
        title="Recover from Trash?"
        message={
          doc
            ? `The files of ${nameOf(doc)} are taken back out of the project’s Google Drive Trash. It returns to Archived, where you can restore it.${
                doc.recoverableUntil && new Date(doc.recoverableUntil) < new Date() ? ' It has been in the Trash for over 30 days, so Google may already have removed the files.' : ''
              }`
            : ''
        }
        confirmLabel="Recover"
        onConfirm={async () => {
          const result = await recoverDocument(doc.id)
          onDone(
            result.filesGone
              ? `${nameOf(doc)} recovered to Archived. ${result.filesGone} file(s) were no longer in Google Drive; their history is kept.`
              : `${nameOf(doc)} recovered to Archived.`,
          )
        }}
        onClose={onClose}
      />
    </>
  )
}

function ArchiveForm({ doc, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const [confirmGfc, setConfirmGfc] = useState(false)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const isGfc = Boolean(doc.currentGfcRevisionId ?? doc.currentGfc)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await archiveDocument(doc.id, { reason: reason.trim() || undefined, confirmGfc: isGfc ? confirmGfc : undefined })
      onDone(`${nameOf(doc)} archived.`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm text-charcoal">
        <strong className="font-medium text-chocolate">{nameOf(doc)}</strong> will be hidden from the project team. Its files and history are kept, and it can
        be restored at any time.
      </p>
      {isGfc && (
        <Alert tone="warning">
          This is the current construction (GFC) drawing. Site teams and contractors will no longer see it.
          <Checkbox className="mt-1" label="I understand, archive it anyway" checked={confirmGfc} onChange={(e) => setConfirmGfc(e.target.checked)} />
        </Alert>
      )}
      <TextAreaField label="Reason (optional)" hint="For example: Replaced by S-105" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
      <Alert>{error}</Alert>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" icon="archive" disabled={busy || (isGfc && !confirmGfc)}>
          {busy ? 'Archiving…' : 'Archive'}
        </Button>
      </div>
    </form>
  )
}

function TrashForm({ doc, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const [confirmText, setConfirmText] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const expected = doc.docNumber ?? doc.title
  const matches = confirmText.trim().toUpperCase() === expected.toUpperCase()
  const reasonOk = reason.trim().length >= 10
  const submit = async (event) => {
    event.preventDefault()
    if (!matches || !reasonOk) return
    setBusy(true)
    setError(null)
    try {
      const result = await trashDocument(doc.id, { reason: reason.trim(), confirmText: confirmText.trim() })
      onDone(`${nameOf(doc)} moved to Trash. It can be recovered until about ${formatDate(result.recoverableUntil)}.`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm text-charcoal">
        All versions of <strong className="font-medium text-chocolate">{nameOf(doc)}</strong> go to the Trash of this project’s Google Drive. You can recover them
        from the Trash tab for 30 days; after that Google removes them for good. The record and its history stay in the app.
      </p>
      <TextAreaField
        label="Why is it being deleted?"
        hint="At least 10 characters. Kept in the audit record."
        value={reason}
        maxLength={500}
        onChange={(e) => setReason(e.target.value)}
        required
      />
      <TextField label={`Type ${expected} to confirm`} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" required />
      <Alert>{error}</Alert>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" icon="trash" disabled={busy || !matches || !reasonOk}>
          {busy ? 'Moving…' : 'Move to Trash'}
        </Button>
      </div>
    </form>
  )
}
