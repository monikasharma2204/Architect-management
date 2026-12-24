import { useCallback, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { SelectField, TextAreaField, TextField } from '../../components/form/Field'
import ActionMenu from '../../components/ui/ActionMenu'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import SearchInput from '../../components/ui/SearchInput'
import { SkeletonRows } from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toastContext'
import { useAsync } from '../../hooks/useAsync'
import { listDocuments } from '../../services/drawings.service'
import { formatDate } from '../../utils/date'
import { fileSize } from '../../utils/fileSize'
import FileTypeIcon from './FileTypeIcon'
import { DisciplineField, FolderField } from './FilingFields'
import { downloadRevision, viewRevision } from './fileAccess'
import LifecycleDialogs from './LifecycleDialogs'
import { FilePicker } from './UploadDrawingDialog'
import StorageChoice from './StorageChoice'
import { defaultTarget } from './storageTargets'
import { useUploads } from './uploadsContext'

/**
 * Other project documents: site, client and Architect instructions, specifications, submittals,
 * certificates, photographs… They keep versions like drawings, but have no GFC classification.
 */
export default function DocumentsPanel({ project, settings, access, drawings, canUpload, storage, storageReady, folders, folderId, onListsChanged, onMove, version: pageVersion }) {
  const { version } = useUploads()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [query, setQuery] = useState({ q: '', category: '', page: 1 })
  const [uploading, setUploading] = useState(null) // { preset } | null
  const [action, setAction] = useState(null)
  const [fileError, setFileError] = useState(null)
  const [changed, setChanged] = useState(0)
  // Opening another folder starts at its first page.
  const [shownFolder, setShownFolder] = useState(folderId)
  if (shownFolder !== folderId) {
    setShownFolder(folderId)
    setQuery((cur) => ({ ...cur, page: 1 }))
  }
  const filters = { ...query, folderId }
  const list = useAsync(() => listDocuments(project.id, filters), `${project.id}|${JSON.stringify(filters)}|${version}|${changed}|${pageVersion}`)
  const setSearch = useCallback((q) => setQuery((cur) => ({ ...cur, q, page: 1 })), [])
  const categories = settings.documentCategories
  const categoryName = (key) => categories.find((c) => c.key === key)?.name ?? key
  const rows = list.data?.data ?? []

  const open = (fn, id) => async () => {
    setFileError(null)
    try {
      await fn(id)
    } catch (err) {
      setFileError(err.message)
    }
  }

  const columns = [
    {
      key: 'doc',
      header: 'Document',
      primary: true,
      render: (d) => (
        <div className="flex min-w-0 items-start gap-3">
          <FileTypeIcon extension={d.current?.extension} />
          <div className="min-w-0">
            <Link to={`/drawings/${d.id}`} className="block font-semibold text-chocolate hover:text-bronze-deep hover:underline">
              {d.title}
            </Link>
            <p className="text-xs text-muted">
              {d.docNumber ? `${d.docNumber} · ` : ''}
              {categoryName(d.category)}
              {d.folder && ` · ${d.folder.name}`}
            </p>
            {(d.linkedDocument || d.task) && (
              <p className="text-xs text-muted">
                About:{' '}
                {d.linkedDocument && (
                  <Link to={`/drawings/${d.linkedDocument.id}`} className="underline hover:text-chocolate">
                    {d.linkedDocument.docNumber ?? d.linkedDocument.title}
                  </Link>
                )}
                {d.task && ` ${d.linkedDocument ? '· ' : ''}Task: ${d.task.title}`}
              </p>
            )}
          </div>
        </div>
      ),
    },
    { key: 'discipline', header: 'Discipline', render: (d) => <span className="text-sm text-charcoal">{d.discipline?.name ?? '—'}</span> },
    {
      key: 'version',
      header: 'Version',
      render: (d) => <span className="text-sm font-medium text-chocolate">{d.current?.revisionLabel ?? '—'}</span>,
    },
    {
      key: 'uploaded',
      header: 'Uploaded',
      render: (d) =>
        d.current ? (
          <div className="text-sm">
            <p className="text-charcoal">{formatDate(d.current.uploadedAt)}</p>
            <p className="text-xs text-muted">
              {d.current.uploadedBy?.name ?? '—'}
              {d.current.sizeBytes ? ` · ${fileSize(d.current.sizeBytes)}` : ''}
            </p>
          </div>
        ) : (
          '—'
        ),
    },
    {
      key: 'open',
      header: 'Open',
      render: (d) =>
        d.current?.hasFile ? (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" icon="eye" onClick={open(viewRevision, d.current.id)} className="min-h-11 sm:min-h-9">
              View
            </Button>
            <Button size="sm" variant="outline" icon="download" onClick={open(downloadRevision, d.current.id)} className="min-h-11 sm:min-h-9">
              Download
            </Button>
          </div>
        ) : (
          <span className="text-xs text-muted">No file</span>
        ),
    },
  ]

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="grid flex-1 gap-3 sm:grid-cols-2 lg:max-w-2xl">
          <SearchInput value={query.q} onChange={setSearch} placeholder="Search number or name" />
          <SelectField
            label="Document type"
            className="[&_label]:sr-only [&>div]:mt-0"
            value={query.category}
            onChange={(e) => setQuery((cur) => ({ ...cur, category: e.target.value, page: 1 }))}
            placeholder="All document types"
            options={categories.map((c) => ({ value: c.key, label: c.name }))}
          />
        </div>
        {canUpload && (
          <Button icon="upload" variant="outline" onClick={() => setUploading({ preset: null })} disabled={!storageReady}>
            Upload Document
          </Button>
        )}
      </div>

      {fileError && <Alert className="mt-3">{fileError}</Alert>}

      <div className="mt-4">
        {list.error ? (
          <ErrorState message={list.error.message} onRetry={list.reload} />
        ) : !list.data ? (
          <SkeletonRows rows={4} />
        ) : rows.length ? (
          <>
            <DataTable
              caption={`Documents in ${project.name}`}
              columns={columns}
              rows={rows}
              actions={(d) => (
                <ActionMenu
                  label={`More actions for ${d.title}`}
                  items={[
                    { label: 'Details and versions', icon: 'history', onClick: () => navigate(`/drawings/${d.id}`) },
                    d.actions.uploadRevision && storageReady && { label: 'Upload new version', icon: 'upload', onClick: () => setUploading({ preset: d }) },
                    d.actions.moveToFolder && { label: 'Move to folder', icon: 'folder', onClick: () => onMove(d) },
                    d.actions.archive && { label: 'Archive', icon: 'archive', onClick: () => setAction({ type: 'archive', doc: d }) },
                  ]}
                />
              )}
            />
            <Pagination meta={list.data.meta} onPage={(page) => setQuery((cur) => ({ ...cur, page }))} />
          </>
        ) : (
          <EmptyState
            icon="document"
            title={query.q || query.category || folderId ? 'No documents match' : 'No documents yet'}
            message={
              query.q || query.category || folderId
                ? 'Try another folder, type or search.'
                : 'Site instructions, specifications, submittals, certificates and photographs will appear here.'
            }
          />
        )}
      </div>

      <UploadDocumentDialog
        open={Boolean(uploading)}
        preset={uploading?.preset ?? null}
        onClose={() => setUploading(null)}
        project={project}
        storage={storage}
        settings={settings}
        access={access}
        drawings={drawings}
        folders={folders}
        folderId={folderId === 'none' ? '' : folderId}
        onListsChanged={onListsChanged}
      />
      <LifecycleDialogs
        action={action}
        onClose={() => setAction(null)}
        onDone={(message) => {
          setAction(null)
          notify(message)
          setChanged((v) => v + 1)
        }}
      />
    </Card>
  )
}

function UploadDocumentDialog({ open, preset, onClose, ...props }) {
  return (
    <Modal open={open} title={preset ? `New version of ${preset.title}` : 'Upload document'} size="md" onClose={onClose}>
      {open && <UploadDocumentForm key={preset?.id ?? 'new'} preset={preset} onClose={onClose} {...props} />}
    </Modal>
  )
}

function UploadDocumentForm({ preset, onClose, project, settings, access, drawings, folders, folderId, storage, onListsChanged }) {
  const { enqueue } = useUploads()
  const disciplines = settings.disciplines.filter((d) => d.isActive && (access.allDisciplines || access.disciplineIds.includes(d.id)))
  const [form, setForm] = useState({ title: '', category: '', docNumber: '', disciplineId: '', folderId, linkedDocumentId: '', description: '', notes: '', storageConnectionId: defaultTarget(storage) })
  const [file, setFile] = useState(null)
  const [errors, setErrors] = useState({})
  const setValue = (field) => (value) => setForm((f) => ({ ...f, [field]: value }))
  const set = (field) => (event) => setValue(field)(event.target.value)

  const pickFile = (picked) => {
    if (!picked) return
    const extension = picked.name.includes('.') ? picked.name.split('.').pop().toLowerCase() : ''
    if (!settings.allowedExtensions.includes(extension)) {
      setFile(null)
      return setErrors({ file: `This type of file cannot be uploaded. Choose a ${settings.allowedExtensions.map((e) => e.toUpperCase()).join(', ')} file.` })
    }
    if (picked.size > settings.uploadMaxBytes) {
      setFile(null)
      return setErrors({ file: `This file is ${fileSize(picked.size)}. The largest file allowed is ${fileSize(settings.uploadMaxBytes)}.` })
    }
    if (!picked.size) return setErrors({ file: 'This file is empty. Please choose another one.' })
    setErrors({})
    setFile(picked)
    return undefined
  }

  const submit = (event) => {
    event.preventDefault()
    const next = {}
    if (!preset) {
      if (form.title.trim().length < 2) next.title = 'Enter the document name.'
      if (!form.category) next.category = 'Choose the type of document.'
      if (form.docNumber.trim() && !/^[A-Za-z0-9][A-Za-z0-9 ._\-/]*$/.test(form.docNumber.trim())) next.docNumber = 'Use only letters, numbers, spaces and - . / _'
    }
    if (!file) next.file = 'Choose the file to upload.'
    setErrors(next)
    if (Object.keys(next).length) return
    const common = { fileName: file.name, size: file.size, notes: form.notes.trim() || undefined, storageConnectionId: form.storageConnectionId || undefined }
    const request = preset
      ? { target: 'new_revision', documentId: preset.id, ...common }
      : {
          target: 'new_document',
          document: {
            title: form.title.trim(),
            category: form.category,
            docNumber: form.docNumber.trim() || undefined,
            disciplineId: form.disciplineId || undefined,
            folderId: form.folderId || undefined,
            linkedDocumentId: form.linkedDocumentId || undefined,
            description: form.description.trim() || undefined,
          },
          ...common,
        }
    enqueue(project.id, request, file, preset ? `${preset.title} (new version)` : form.title.trim())
    onClose()
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="rounded-lg bg-ivory px-3 py-2 text-sm">
        <span className="text-muted">Project </span>
        <span className="font-medium text-chocolate">
          {project.code} – {project.name}
        </span>
      </p>
      {!preset && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              label="Type of document"
              value={form.category}
              onChange={set('category')}
              placeholder="Choose a type"
              options={settings.documentCategories.map((c) => ({ value: c.key, label: c.name }))}
              error={errors.category}
              required
            />
            <TextField label="Number (optional)" hint="For example SI-014" value={form.docNumber} onChange={set('docNumber')} error={errors.docNumber} maxLength={50} autoComplete="off" />
          </div>
          <TextField label="Document name" hint="For example Shift column C4 by 150 mm" value={form.title} onChange={set('title')} error={errors.title} required maxLength={200} />
          <div className="grid gap-4 sm:grid-cols-2">
            <DisciplineField
              label="Discipline (optional)"
              disciplines={disciplines}
              value={form.disciplineId}
              onChange={setValue('disciplineId')}
              placeholder="Not specific"
              canAdd={access.permissions.includes('drawings.settings')}
              onAdded={onListsChanged}
            />
            <FolderField project={project} folders={folders} value={form.folderId} onChange={setValue('folderId')} onAdded={onListsChanged} />
          </div>
          <SelectField
            label="About a drawing (optional)"
            value={form.linkedDocumentId}
            onChange={set('linkedDocumentId')}
            placeholder="Not linked"
            options={drawings.map((d) => ({ value: d.id, label: `${d.docNumber} – ${d.title}` }))}
          />
          <TextAreaField label="Description (optional)" value={form.description} onChange={set('description')} maxLength={2000} />
        </>
      )}
      <FilePicker file={file} onPick={pickFile} settings={settings} error={errors.file} />
      <TextAreaField label="Remarks (optional)" value={form.notes} onChange={set('notes')} maxLength={2000} />
      <StorageChoice storage={storage} value={form.storageConnectionId} onChange={setValue('storageConnectionId')} />
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" icon="upload">
          Upload now
        </Button>
      </div>
    </form>
  )
}
