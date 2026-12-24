import { useState } from 'react'
import { TextField } from '../../components/form/Field'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'

/**
 * "+ New …" link that opens a small form in place (no second dialog, and safe inside another form).
 * `fields`: [{ key, label, hint?, maxLength }]. `onAdd(values)` saves; its error message is shown here.
 */
export default function InlineAdd({ label, fields, onAdd }) {
  const [open, setOpen] = useState(false)
  const [values, setValues] = useState({})
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const complete = fields.every((f) => values[f.key]?.trim())

  const close = () => {
    setOpen(false)
    setValues({})
    setError(null)
  }
  const save = async () => {
    if (!complete || busy) return
    setBusy(true)
    setError(null)
    try {
      await onAdd(Object.fromEntries(fields.map((f) => [f.key, values[f.key].trim()])))
      close()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <Button variant="ghost" size="sm" icon="plus" onClick={() => setOpen(true)} className="mt-1">
        {label}
      </Button>
    )
  }
  return (
    <div
      className="mt-2 space-y-3 rounded-lg border border-line bg-ivory/60 p-3"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
          e.preventDefault()
          save()
        }
      }}
    >
      {fields.map((f, i) => (
        <TextField
          key={f.key}
          label={f.label}
          hint={f.hint}
          maxLength={f.maxLength}
          value={values[f.key] ?? ''}
          onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
          autoComplete="off"
          autoFocus={i === 0}
        />
      ))}
      <Alert>{error}</Alert>
      <div className="flex gap-2">
        <Button size="sm" onClick={save} disabled={!complete || busy}>
          {busy ? 'Adding…' : 'Add'}
        </Button>
        <Button size="sm" variant="outline" onClick={close} disabled={busy}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
