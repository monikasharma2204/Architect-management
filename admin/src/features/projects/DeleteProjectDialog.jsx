import { useState } from 'react'
import { TextField } from '../../components/form/Field'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { deleteProject } from '../../services/projects.service'

/** Permanent removal from the app. The person types the project code to confirm. */
export default function DeleteProjectDialog({ project, onClose, onDeleted }) {
  return (
    <Modal open={Boolean(project)} title={project ? `Delete ${project.name}?` : ''} size="sm" onClose={onClose}>
      {project && <DeleteForm key={project.id} project={project} onClose={onClose} onDeleted={onDeleted} />}
    </Modal>
  )
}

function DeleteForm({ project, onClose, onDeleted }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const matches = code.trim().toUpperCase() === project.code

  const submit = async (event) => {
    event.preventDefault()
    if (!matches) return
    setBusy(true)
    setError(null)
    try {
      await deleteProject(project.id, code.trim())
      onDeleted(project)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm text-charcoal">
        The project, its team list and everything filed under it disappear from the Admin app for everyone. This cannot be undone here.
        To keep it for reference, use <strong>Archive</strong> instead.
      </p>
      <TextField
        label={`Type ${project.code} to confirm`}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        autoComplete="off"
        disabled={busy}
      />
      <Alert>{error}</Alert>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" icon="trash" disabled={!matches || busy}>
          {busy ? 'Deleting…' : 'Delete project'}
        </Button>
      </div>
    </form>
  )
}
