import { useId, useRef, useState } from 'react'
import { SelectField, TextAreaField, TextField } from '../../components/form/Field'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import Icon from '../../components/icons/Icon'
import { cn } from '../../utils/cn'
import { fileSize } from '../../utils/fileSize'
import { DisciplineField, FolderField } from './FilingFields'
import StorageChoice from './StorageChoice'
import { defaultTarget } from './storageTargets'
import { useUploads } from './uploadsContext'

const STEPS = ['What', 'Details', 'File', 'Check']

// Plain-language help for the Architect's status choices.
const STATUS_HELP = {
  gfc: 'Approved for construction. Site teams see it straight away and it replaces the previous GFC.',
  for_information: 'Shared for reference only. Not for construction.',
  preliminary: 'An early version. Not for construction.',
  tender: 'Issued for pricing and tender. Not for construction.',
  for_coordination: 'Shared with consultants to coordinate. Not for construction.',
  under_review: 'Send it for review first. It goes live only after approval.',
}

/**
 * Step-by-step upload: 1 what (new drawing or new version), 2 details, 3 file, 4 check and upload.
 * The file goes up in the background (Uploads tray), so the dialog closes straight away.
 * `preset`: a drawing row to upload a new version of (skips step 1).
 * `folderId`: the folder open on the page, chosen to start with. `onListsChanged`: a folder or discipline was added here.
 */
export default function UploadDrawingDialog({ open, onClose, preset, ...props }) {
  return (
    <Modal open={open} title={preset ? `New version of ${preset.docNumber}` : 'Upload drawing'} size="md" onClose={onClose}>
      {open && <UploadForm key={preset?.id ?? 'new'} onClose={onClose} preset={preset} {...props} />}
    </Modal>
  )
}

function UploadForm({ onClose, project, settings, access, drawings, preset, folders = [], folderId = '', storage, onListsChanged }) {
  const { enqueue } = useUploads()
  const canChooseStatus = access.permissions.includes('drawings.upload_gfc')
  const statuses = settings.issueStatuses.filter((s) => s.isActive && s.selectableByArchitect)
  const disciplines = settings.disciplines.filter((d) => d.isActive && (access.allDisciplines || access.disciplineIds.includes(d.id)))

  const [step, setStep] = useState(preset ? 1 : 0)
  const [kind, setKind] = useState(preset ? 'new_revision' : null)
  const [form, setForm] = useState({
    documentId: preset?.id ?? '',
    docNumber: '',
    title: '',
    disciplineId: disciplines.length === 1 ? disciplines[0].id : '',
    folderId,
    level: '',
    description: '',
    issueStatusKey: canChooseStatus ? (statuses.find((s) => s.isGfc)?.key ?? '') : '',
    notes: '',
    storageConnectionId: defaultTarget(storage),
  })
  const [file, setFile] = useState(null)
  const [errors, setErrors] = useState({})
  const setValue = (field) => (value) => setForm((f) => ({ ...f, [field]: value }))
  const set = (field) => (event) => setValue(field)(event.target.value)

  const revisionTarget = kind === 'new_revision' ? (preset ?? drawings.find((d) => d.id === form.documentId)) : null
  const chosenStatus = statuses.find((s) => s.key === form.issueStatusKey)

  const checkDetails = () => {
    const next = {}
    if (kind === 'new_revision' && !form.documentId) next.documentId = 'Choose the drawing this is a new version of.'
    if (kind === 'new_drawing') {
      if (!form.docNumber.trim()) next.docNumber = 'Enter the drawing number, for example S-101.'
      else if (!/^[A-Za-z0-9][A-Za-z0-9 ._\-/]*$/.test(form.docNumber.trim())) next.docNumber = 'Use only letters, numbers, spaces and - . / _'
      if (form.title.trim().length < 2) next.title = 'Enter the drawing name, for example Ground floor slab.'
      if (!form.disciplineId) next.disciplineId = 'Choose a discipline.'
    }
    if (canChooseStatus && !form.issueStatusKey) next.issueStatusKey = 'Choose a status.'
    setErrors(next)
    return !Object.keys(next).length
  }

  const pickFile = (picked) => {
    if (!picked) return
    const extension = picked.name.split('.').pop().toLowerCase()
    if (!picked.name.includes('.') || !settings.allowedExtensions.includes(extension)) {
      setFile(null)
      setErrors({ file: `This type of file cannot be uploaded. Choose a ${settings.allowedExtensions.map((e) => e.toUpperCase()).join(', ')} file.` })
      return
    }
    if (picked.size > settings.uploadMaxBytes) {
      setFile(null)
      setErrors({ file: `This file is ${fileSize(picked.size)}. The largest file allowed is ${fileSize(settings.uploadMaxBytes)}.` })
      return
    }
    if (picked.size === 0) {
      setErrors({ file: 'This file is empty. Please choose another one.' })
      return
    }
    setErrors({})
    setFile(picked)
  }

  const next = () => {
    if (step === 0 && !kind) return setErrors({ kind: 'Choose one of the two options.' })
    if (step === 1 && !checkDetails()) return undefined
    if (step === 2 && !file) return setErrors({ file: 'Choose the file to upload.' })
    setErrors({})
    setStep((s) => s + 1)
    return undefined
  }

  const submit = () => {
    const common = { fileName: file.name, size: file.size, notes: form.notes.trim() || undefined, issueStatusKey: canChooseStatus ? form.issueStatusKey : undefined, storageConnectionId: form.storageConnectionId || undefined }
    const request =
      kind === 'new_revision'
        ? { target: 'new_revision', documentId: form.documentId, ...common }
        : {
            target: 'new_drawing',
            drawing: {
              docNumber: form.docNumber.trim(),
              title: form.title.trim(),
              disciplineId: form.disciplineId,
              folderId: form.folderId || undefined,
              level: form.level.trim() || undefined,
              description: form.description.trim() || undefined,
            },
            ...common,
          }
    const label = kind === 'new_revision' ? `${revisionTarget.docNumber} – ${revisionTarget.title}` : `${form.docNumber.trim()} – ${form.title.trim()}`
    enqueue(project.id, request, file, label)
    onClose()
  }

  const goesLive = canChooseStatus && chosenStatus?.isGfc

  return (
    <div className="space-y-5">
      <StepIndicator step={step} />

      {step === 0 && (
        <fieldset className="space-y-3">
          <legend className="mb-3 text-sm font-medium text-chocolate">What are you uploading?</legend>
          <Choice selected={kind === 'new_drawing'} onSelect={() => setKind('new_drawing')} icon="plus" title="A new drawing" text="A drawing that is not in this project yet." />
          <Choice
            selected={kind === 'new_revision'}
            onSelect={() => setKind('new_revision')}
            icon="layers"
            title="A new version of an existing drawing"
            text="An updated copy of a drawing already listed. It becomes the next version (V2, V3…)."
            disabled={!drawings.length}
          />
          {errors.kind && <Alert>{errors.kind}</Alert>}
        </fieldset>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-ivory px-3 py-2 text-sm">
            <span className="text-muted">Project</span>
            <span className="font-medium text-chocolate">
              {project.code} – {project.name}
            </span>
            <span className="text-muted sm:ml-auto">
              Version: <span className="font-medium text-chocolate">{kind === 'new_drawing' ? 'V1' : 'next number'}</span> (given automatically)
            </span>
          </p>
          {kind === 'new_revision' ? (
            preset ? (
              <Summary rows={[['Drawing', `${preset.docNumber} – ${preset.title}`], ['Discipline', preset.discipline?.name]]} />
            ) : (
              <SelectField
                label="Which drawing is this a new version of?"
                value={form.documentId}
                onChange={set('documentId')}
                placeholder="Choose a drawing"
                options={drawings.map((d) => ({ value: d.id, label: `${d.docNumber} – ${d.title}` }))}
                error={errors.documentId}
                required
              />
            )
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <DisciplineField
                  label="Discipline"
                  disciplines={disciplines}
                  value={form.disciplineId}
                  onChange={setValue('disciplineId')}
                  placeholder="Choose a discipline"
                  error={errors.disciplineId}
                  required
                  canAdd={access.permissions.includes('drawings.settings')}
                  onAdded={onListsChanged}
                />
                <FolderField project={project} folders={folders} value={form.folderId} onChange={setValue('folderId')} onAdded={onListsChanged} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="Drawing number" hint="For example S-101" value={form.docNumber} onChange={set('docNumber')} error={errors.docNumber} required maxLength={50} autoComplete="off" />
                <TextField label="Floor or area (optional)" hint="For example Ground floor, Terrace" value={form.level} onChange={set('level')} maxLength={60} />
              </div>
              <TextField label="Drawing name" hint="For example Ground floor slab reinforcement" value={form.title} onChange={set('title')} error={errors.title} required maxLength={200} />
              <TextAreaField label="Drawing description (optional)" hint="What this drawing shows" value={form.description} onChange={set('description')} maxLength={2000} />
            </>
          )}

          {canChooseStatus ? (
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-chocolate">Status</legend>
              <div className="space-y-2">
                {statuses.map((s) => (
                  <label
                    key={s.key}
                    className={cn(
                      'flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 transition-colors',
                      form.issueStatusKey === s.key ? 'border-bronze bg-cream/60' : 'border-line hover:border-line-strong',
                    )}
                  >
                    <input type="radio" name="issueStatus" value={s.key} checked={form.issueStatusKey === s.key} onChange={set('issueStatusKey')} className="mt-1 size-4 accent-chocolate" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-chocolate">
                        {s.name}
                        {s.isGfc && <span className="ml-2 text-xs font-normal text-muted">(usual choice)</span>}
                      </span>
                      <span className="block text-xs text-muted">{STATUS_HELP[s.key] ?? 'Shared with the project team. Not for construction.'}</span>
                    </span>
                  </label>
                ))}
              </div>
              {errors.issueStatusKey && <Alert className="mt-2">{errors.issueStatusKey}</Alert>}
            </fieldset>
          ) : (
            <Alert tone="info">This drawing will be sent for review by the Architect or an Admin. The site team will see it only after it is approved.</Alert>
          )}

          <TextAreaField
            label={kind === 'new_revision' ? 'What changed in this version? (optional)' : 'Instructions or remarks (optional)'}
            hint="Anything the reviewer or team should know about this version"
            value={form.notes}
            onChange={set('notes')}
            maxLength={2000}
          />
        </div>
      )}

      {step === 2 && <FilePicker file={file} onPick={pickFile} settings={settings} error={errors.file} />}

      {step === 3 && (
        <div className="space-y-4">
          <Summary
            rows={[
              ['Project', `${project.code} – ${project.name}`],
              kind === 'new_revision'
                ? ['Drawing', `${revisionTarget.docNumber} – ${revisionTarget.title} (new version)`]
                : ['Drawing', `${form.docNumber.trim()} – ${form.title.trim()}`],
              kind === 'new_drawing' ? ['Discipline', disciplines.find((d) => d.id === form.disciplineId)?.name] : null,
              kind === 'new_drawing' ? ['Folder', folders.find((f) => f.id === form.folderId)?.name ?? 'Not in a folder'] : null,
              ['Status', canChooseStatus ? chosenStatus?.name : 'Under Review'],
              ['Version', kind === 'new_drawing' ? 'V1' : 'Next version number (given automatically)'],
              ['File', `${file.name} · ${file.name.split('.').pop().toUpperCase()} · ${fileSize(file.size)}`],
              form.notes.trim() ? ['Notes', form.notes.trim()] : null,
            ].filter(Boolean)}
          />
          <StorageChoice storage={storage} value={form.storageConnectionId} onChange={setValue('storageConnectionId')} />
          <Alert tone="info" icon={goesLive ? 'check-circle' : 'clock'}>
            {goesLive
              ? 'As soon as the upload finishes, this becomes the current GFC drawing and the site team can see it.'
              : canChooseStatus && chosenStatus?.key !== 'under_review'
                ? `It will be shared as ${chosenStatus?.name}. The current GFC drawing stays as it is.`
                : 'It will wait for review by the Architect or an Admin before anyone on site can see it.'}
          </Alert>
        </div>
      )}

      <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={step === 0 || (preset && step === 1) ? onClose : () => setStep((s) => s - 1)}>
          {step === 0 || (preset && step === 1) ? 'Cancel' : 'Back'}
        </Button>
        {step < 3 ? (
          <Button icon="arrow-right" onClick={next}>
            Next
          </Button>
        ) : (
          <Button icon="upload" onClick={submit}>
            Upload now
          </Button>
        )}
      </div>
    </div>
  )
}

function StepIndicator({ step }) {
  return (
    <ol className="flex items-center gap-2 text-xs" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
      {STEPS.map((name, i) => (
        <li key={name} className="flex flex-1 items-center gap-2" aria-current={i === step ? 'step' : undefined}>
          <span
            className={cn(
              'inline-flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
              i < step ? 'border-chocolate bg-chocolate text-white' : i === step ? 'border-bronze bg-cream text-chocolate' : 'border-line text-muted',
            )}
          >
            {i < step ? <Icon name="check-circle" size={14} /> : i + 1}
          </span>
          <span className={cn('hidden sm:inline', i === step ? 'font-medium text-chocolate' : 'text-muted')}>{name}</span>
          {i < STEPS.length - 1 && <span aria-hidden="true" className="h-px flex-1 bg-line" />}
        </li>
      ))}
    </ol>
  )
}

function Choice({ selected, onSelect, icon, title, text, disabled }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        'flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        selected ? 'border-bronze bg-cream/60' : 'border-line hover:border-line-strong',
      )}
    >
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-cream text-bronze-deep">
        <Icon name={icon} size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-chocolate">{title}</span>
        <span className="block text-sm text-muted">{text}</span>
      </span>
      {selected && <Icon name="check-circle" size={20} className="shrink-0 text-chocolate" />}
    </button>
  )
}

export function FilePicker({ file, onPick, settings, error }) {
  const inputId = useId()
  const input = useRef(null)
  const [dragging, setDragging] = useState(false)
  return (
    <div className="space-y-3">
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          onPick(e.dataTransfer.files?.[0])
        }}
        className={cn(
          'flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors focus-within:border-bronze',
          dragging ? 'border-bronze bg-cream/60' : 'border-line-strong hover:border-bronze',
        )}
      >
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-cream text-bronze-deep">
          <Icon name="upload" size={22} />
        </span>
        <span className="font-medium text-chocolate">{file ? 'Choose a different file' : 'Choose a file'}</span>
        <span className="text-sm text-muted">or drag it here</span>
        <span className="text-xs text-muted">
          {settings.allowedExtensions.map((e) => e.toUpperCase()).join(', ')} · up to {fileSize(settings.uploadMaxBytes)}
        </span>
        <input
          ref={input}
          id={inputId}
          type="file"
          className="sr-only"
          accept={settings.allowedExtensions.map((e) => `.${e}`).join(',')}
          onChange={(e) => onPick(e.target.files?.[0])}
        />
      </label>
      {file && (
        <p className="flex items-center gap-2 rounded-lg bg-ivory px-3 py-2 text-sm text-charcoal">
          <Icon name="file-check" size={18} className="shrink-0 text-success" />
          <span className="min-w-0 flex-1 truncate" title={file.name}>
            {file.name}
          </span>
          <span className="shrink-0 text-xs text-muted">
            {file.name.split('.').pop().toUpperCase()} · {fileSize(file.size)}
          </span>
        </p>
      )}
      {error && <Alert>{error}</Alert>}
    </div>
  )
}

export function Summary({ rows }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-xl bg-ivory p-4 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted">{label}</dt>
          <dd className="min-w-0 break-words text-charcoal">{value || '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
