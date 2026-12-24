import { useCallback, useState } from 'react'
import { SelectField, TextField } from '../../components/form/Field'
import ActionMenu from '../../components/ui/ActionMenu'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import Modal from '../../components/ui/Modal'
import Icon from '../../components/icons/Icon'
import { createFolder, deleteFolder, moveToFolder, renameFolder } from '../../services/drawings.service'
import { cn } from '../../utils/cn'

/**
 * The Folders box above the lists. Choosing a folder shows only what is in it.
 * `countKey`: which figure to show, matching the open tab (register, all or documents).
 * `value`: '' (everything), a folder id, or 'none' (not in a folder).
 */
export default function FoldersBox({ project, state, countKey, value, onChange, onChanged }) {
  const [editing, setEditing] = useState(null) // { folder } | { folder: null } | null
  const [deleting, setDeleting] = useState(null)
  const closeEdit = useCallback(() => setEditing(null), [])
  const data = state.data

  if (state.error) return <Alert>{state.error.message}</Alert>
  if (!data || (!data.folders.length && !data.canCreate)) return null
  const total = data.folders.reduce((sum, f) => sum + f.counts[countKey], data.unfiled[countKey])

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl">Folders</h2>
        {data.canCreate && (
          <Button size="sm" variant="outline" icon="plus" onClick={() => setEditing({ folder: null })} className="min-h-11 sm:min-h-9">
            New folder
          </Button>
        )}
      </div>
      {data.folders.length ? (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <FolderTile icon="layers" name="Everything" count={total} selected={!value} onSelect={() => onChange('')} />
          {data.folders.map((f) => (
            <FolderTile
              key={f.id}
              name={f.name}
              count={f.counts[countKey]}
              selected={value === f.id}
              onSelect={() => onChange(f.id)}
              menu={
                f.canManage && (
                  <ActionMenu
                    label={`Actions for folder ${f.name}`}
                    items={[
                      { label: 'Rename', icon: 'edit', onClick: () => setEditing({ folder: f }) },
                      { label: 'Delete folder', icon: 'trash', tone: 'danger', onClick: () => setDeleting(f) },
                    ]}
                  />
                )
              }
            />
          ))}
          <FolderTile icon="inbox" name="Not in a folder" count={data.unfiled[countKey]} selected={value === 'none'} onSelect={() => onChange('none')} />
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">No folders yet. Make folders such as “Ground floor” or “Tender set” to keep drawings sorted.</p>
      )}

      <Modal open={Boolean(editing)} title={editing?.folder ? 'Rename folder' : 'New folder'} size="sm" onClose={closeEdit}>
        {editing && (
          <FolderForm
            folder={editing.folder}
            onSave={(name) => (editing.folder ? renameFolder(editing.folder.id, name) : createFolder(project.id, name))}
            onClose={closeEdit}
            onDone={() => {
              closeEdit()
              onChanged()
            }}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={Boolean(deleting)}
        title="Delete folder?"
        tone="danger"
        message={deleting ? `Only the folder “${deleting.name}” is deleted. Drawings and documents in it are kept and move to “Not in a folder”.` : ''}
        confirmLabel="Delete folder"
        onConfirm={async () => {
          await deleteFolder(deleting.id)
          if (value === deleting.id) onChange('')
          onChanged()
        }}
        onClose={() => setDeleting(null)}
      />
    </Card>
  )
}

function FolderTile({ icon = 'folder', name, count, selected, onSelect, menu }) {
  return (
    <li className={cn('flex items-center rounded-lg border transition-colors', selected ? 'border-bronze bg-cream/60' : 'border-line hover:border-bronze')}>
      <button
        type="button"
        onClick={onSelect}
        aria-pressed={selected}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-2.5 rounded-lg px-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze"
      >
        <Icon name={icon} size={20} className="text-bronze-deep" />
        <span className="min-w-0 flex-1 truncate text-sm font-medium text-chocolate" title={name}>
          {name}
        </span>
        <span className="text-xs text-muted tabular-nums">{count}</span>
      </button>
      {menu}
    </li>
  )
}

function FolderForm({ folder, onSave, onClose, onDone }) {
  const [name, setName] = useState(folder?.name ?? '')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const submit = async (event) => {
    event.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    setError(null)
    try {
      await onSave(name.trim())
      onDone()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <TextField label="Folder name" hint="For example Ground floor" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="off" required />
      <Alert>{error}</Alert>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || !name.trim()}>
          {busy ? 'Saving…' : folder ? 'Save' : 'Create folder'}
        </Button>
      </div>
    </form>
  )
}

/** Puts one drawing or document in a folder. `doc`: the row, or null when closed. */
export function MoveToFolderDialog({ doc, folders, onClose, onDone }) {
  return (
    <Modal open={Boolean(doc)} title="Move to folder" size="sm" onClose={onClose}>
      {doc && <MoveForm key={doc.id} doc={doc} folders={folders} onClose={onClose} onDone={onDone} />}
    </Modal>
  )
}

function MoveForm({ doc, folders, onClose, onDone }) {
  const [folderId, setFolderId] = useState(doc.folder?.id ?? '')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const label = [doc.docNumber, doc.title].filter(Boolean).join(' – ')
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const { folder } = await moveToFolder(doc.id, folderId || null)
      onDone(folder ? `${label} moved to ${folder.name}.` : `${label} taken out of its folder.`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm font-medium text-chocolate">{label}</p>
      <SelectField
        label="Folder"
        value={folderId}
        onChange={(e) => setFolderId(e.target.value)}
        placeholder="Not in a folder"
        options={folders.map((f) => ({ value: f.id, label: f.name }))}
      />
      <Alert>{error}</Alert>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || folderId === (doc.folder?.id ?? '')}>
          {busy ? 'Moving…' : 'Move'}
        </Button>
      </div>
    </form>
  )
}
