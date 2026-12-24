import { useState } from 'react'
import { TextField } from '../../components/form/Field'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { createDiscipline, updateDiscipline } from '../../services/drawings.service'

/** The company-wide discipline list: add, rename, and switch off the ones no longer used. */
export default function DisciplinesDialog({ open, onClose, disciplines, onChanged }) {
  return (
    <Modal open={open} title="Disciplines" subtitle="Used by every project." size="md" onClose={onClose}>
      {open && <Disciplines disciplines={disciplines} onChanged={onChanged} />}
    </Modal>
  )
}

function Disciplines({ disciplines, onChanged }) {
  const [form, setForm] = useState({ name: '', code: '' })
  const [editing, setEditing] = useState(null) // { id, name, code }
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const run = async (action, after) => {
    setBusy(true)
    setError(null)
    try {
      await action()
      after?.()
      onChanged()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  const add = (event) => {
    event.preventDefault()
    run(
      () => createDiscipline({ name: form.name.trim(), code: form.code.trim() }),
      () => setForm({ name: '', code: '' }),
    )
  }
  const saveEdit = (event) => {
    event.preventDefault()
    run(
      () => updateDiscipline(editing.id, { name: editing.name.trim(), code: editing.code.trim() }),
      () => setEditing(null),
    )
  }

  return (
    <div className="space-y-4">
      <form onSubmit={add} noValidate className="grid items-start gap-3 rounded-xl border border-line bg-ivory/60 p-3 sm:grid-cols-[1fr_8rem_auto]">
        <TextField label="New discipline" hint="For example Solar" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} maxLength={60} autoComplete="off" />
        <TextField label="Short code" hint="For example SOL" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} maxLength={6} autoComplete="off" />
        <Button type="submit" icon="plus" disabled={busy || form.name.trim().length < 2 || !form.code.trim()} className="sm:mt-[1.625rem]">
          Add
        </Button>
      </form>
      <Alert>{error}</Alert>
      <ul className="divide-y divide-line rounded-xl border border-line">
        {disciplines.map((d) => (
          <li key={d.id} className="px-3 py-2">
            {editing?.id === d.id ? (
              <form onSubmit={saveEdit} noValidate className="grid items-end gap-3 sm:grid-cols-[1fr_7rem_auto]">
                <TextField label="Name" value={editing.name} onChange={(e) => setEditing((x) => ({ ...x, name: e.target.value }))} maxLength={60} autoFocus />
                <TextField label="Code" value={editing.code} onChange={(e) => setEditing((x) => ({ ...x, code: e.target.value }))} maxLength={6} />
                <div className="flex gap-2">
                  <Button type="submit" disabled={busy || editing.name.trim().length < 2 || !editing.code.trim()}>
                    Save
                  </Button>
                  <Button variant="outline" onClick={() => setEditing(null)} disabled={busy}>
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1">
                <span className="w-12 shrink-0 text-xs font-semibold text-bronze-deep">{d.code}</span>
                <span className={`min-w-0 flex-1 text-sm ${d.isActive ? 'text-chocolate' : 'text-muted'}`}>
                  {d.name}
                  {!d.isActive && ' (switched off)'}
                </span>
                <Button size="sm" variant="ghost" icon="edit" onClick={() => setEditing({ id: d.id, name: d.name, code: d.code })} disabled={busy} aria-label={`Rename ${d.name}`}>
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => run(() => updateDiscipline(d.id, { isActive: !d.isActive }))}
                  disabled={busy}
                  aria-label={`Switch ${d.isActive ? 'off' : 'on'} ${d.name}`}
                >
                  {d.isActive ? 'Switch off' : 'Switch on'}
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">A discipline that is switched off leaves the upload form. Drawings already in it stay as they are.</p>
    </div>
  )
}
