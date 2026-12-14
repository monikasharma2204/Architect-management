import { useEffect, useRef, useState } from 'react'
import Icon from '../../components/icons/Icon'
import Combobox from '../../components/form/Combobox'
import { SelectField, TextAreaField, TextField } from '../../components/form/Field'
import { formErrors, INPUT } from '../../components/form/formUtils'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import IconButton from '../../components/ui/IconButton'
import Modal from '../../components/ui/Modal'
import { useToast } from '../../components/ui/toastContext'
import { PROJECT_STATUS, PROJECT_TYPES } from '../../config/access'
import { HEALTH } from '../../config/dashboard'
import { useAsync } from '../../hooks/useAsync'
import { createProject, getProject, removeProjectCover, updateProject, uploadProjectCover } from '../../services/projects.service'
import { listRoles } from '../../services/roles.service'
import { listUserOptions } from '../../services/users.service'
import { cn } from '../../utils/cn'
import { useSession } from '../auth/sessionContext'
import { prepareCoverImage } from './coverImage'
import ProjectCover from './ProjectCover'
import { matchName, useIndiaLocations } from './useIndiaLocations'

const toInputDate = (value) => (value ? String(value).slice(0, 10) : '')

/** Create or edit a project. `project` is null (closed), {} (new) or a project. */
export default function ProjectFormModal({ project, onClose, onSaved }) {
  return (
    <Modal
      open={Boolean(project)}
      title={project?.id ? `Edit ${project.name}` : 'Create Project'}
      subtitle={project?.id ? project.code : 'Add the project details, a cover photo and the team. You are added to the team automatically.'}
      onClose={onClose}
      size="lg"
    >
      {project && <ProjectForm key={project.id ?? 'new'} project={project} onClose={onClose} onSaved={onSaved} />}
    </Modal>
  )
}

function ProjectForm({ project, onClose, onSaved }) {
  const isNew = !project.id
  const { can } = useSession()
  const { notify } = useToast()
  const canAssignTeam = isNew && can('projects.manage_members')
  const [values, setValues] = useState({
    code: project.code ?? '',
    name: project.name ?? '',
    clientName: project.clientName ?? '',
    type: project.type ?? '',
    status: project.status ?? 'planned',
    health: project.health ?? '',
    location: project.location ?? '',
    city: project.city ?? '',
    state: project.state ?? '',
    floors: project.floors ?? '',
    startDate: toInputDate(project.startDate),
    plannedEndDate: toInputDate(project.plannedEndDate),
    actualEndDate: toInputDate(project.actualEndDate),
    progressPct: String(project.progressPct ?? 0),
    description: project.description ?? '',
  })
  const [cover, setCover] = useState({ file: null, preview: null, remove: false })
  const [team, setTeam] = useState([])
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const { fields, message } = formErrors(error)
  const set = (name) => (event) => setValues((v) => ({ ...v, [name]: event.target.value }))

  // State and City pickers. Older projects may hold e.g. "rajasthan"; show and save the official spelling.
  const locations = useIndiaLocations()
  const stateNames = locations?.map((s) => s.name) ?? []
  const stateName = locations ? matchName(stateNames, values.state) : values.state
  const cities = locations?.find((s) => s.name === stateName)?.cities ?? []
  const cityName = matchName(cities, values.city)

  useEffect(() => () => cover.preview && URL.revokeObjectURL(cover.preview), [cover.preview])

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError(null)
    const body = {
      code: values.code,
      name: values.name,
      clientName: values.clientName || null,
      type: values.type || null,
      status: values.status,
      health: values.health || null,
      location: values.location || null,
      city: cityName || null,
      state: stateName || null,
      floors: values.floors || null,
      startDate: values.startDate || null,
      plannedEndDate: values.plannedEndDate || null,
      progressPct: Number(values.progressPct) || 0,
      description: values.description || null,
      ...(isNew ? { members: team.map((m) => ({ userId: m.user.id, roleId: m.roleId || null })) } : { actualEndDate: values.actualEndDate || null }),
    }
    let saved
    try {
      saved = isNew ? await createProject(body) : await updateProject(project.id, body)
    } catch (err) {
      setError(err)
      setSaving(false)
      return
    }
    // The project is saved; the cover is a second step so a failed upload never loses the details.
    try {
      if (cover.file) saved = await uploadProjectCover(saved.id, cover.file)
      else if (cover.remove && project.hasCover) saved = await removeProjectCover(saved.id)
    } catch (err) {
      notify(`Project saved, but the cover image was not: ${err.message}`, 'error')
      saved = await getProject(saved.id).catch(() => saved)
    }
    onSaved(saved, isNew)
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <fieldset disabled={saving} className="space-y-6">
        <Section title="Project details">
          <TextField label="Project code" required value={values.code} onChange={set('code')} error={fields.code} placeholder="AC-107" hint="Letters, numbers and dashes. Must be unique." />
          <TextField label="Project name" required value={values.name} onChange={set('name')} error={fields.name} placeholder="Site A – Showroom (Jaipur)" />
          <SelectField label="Project type" value={values.type} onChange={set('type')} error={fields.type} placeholder="Choose…" options={PROJECT_TYPES.map((t) => ({ value: t, label: t }))} />
          <TextField label="Client" value={values.clientName} onChange={set('clientName')} error={fields.clientName} />
          <SelectField label="Status" value={values.status} onChange={set('status')} options={Object.entries(PROJECT_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
          <SelectField label="Health" value={values.health} onChange={set('health')} placeholder="Not set" hint="Sets the progress bar colour." options={['on_track', 'at_risk', 'delayed'].map((value) => ({ value, label: HEALTH[value].label }))} />
        </Section>

        <Section title="Location">
          <Combobox
            label="State / Union Territory"
            value={stateName}
            options={stateNames}
            onChange={(state) => setValues((v) => ({ ...v, state, city: state === stateName ? v.city : '' }))}
            placeholder={locations ? 'Search state…' : 'Loading…'}
            disabled={!locations}
            error={fields.state}
          />
          <Combobox
            label="City"
            value={cityName}
            options={cities}
            onChange={(city) => setValues((v) => ({ ...v, city }))}
            placeholder={stateName ? 'Search city…' : 'Choose a state first'}
            disabled={!stateName || !locations}
            allowCustom
            hint={stateName ? 'Not listed? Type the name and choose “Use …”.' : undefined}
            error={fields.city}
          />
          <TextField label="Site address" value={values.location} onChange={set('location')} error={fields.location} className="sm:col-span-2" />
        </Section>

        <Section title="Schedule and progress">
          <TextField label="Start date" type="date" value={values.startDate} onChange={set('startDate')} error={fields.startDate} />
          <TextField label="Expected completion" type="date" value={values.plannedEndDate} min={values.startDate || undefined} onChange={set('plannedEndDate')} error={fields.plannedEndDate} />
          {!isNew && <TextField label="Actual completion" type="date" value={values.actualEndDate} onChange={set('actualEndDate')} error={fields.actualEndDate} />}
          <TextField label="Physical progress (%)" type="number" inputMode="numeric" min={0} max={100} value={values.progressPct} onChange={set('progressPct')} error={fields.progressPct} />
          <TextField label="Floors" value={values.floors} onChange={set('floors')} error={fields.floors} placeholder="G+2" hint="For example G+2 or B+G+10." />
        </Section>

        <CoverPicker project={project} cover={cover} setCover={setCover} setError={setError} />

        {isNew && (canAssignTeam ? <TeamPicker team={team} setTeam={setTeam} /> : <p className="text-xs text-muted">You will be the first team member. People with permission to manage teams can add others later.</p>)}
        {!isNew && <p className="text-xs text-muted">Team members are managed on the project page.</p>}

        <TextAreaField label="Description" value={values.description} onChange={set('description')} error={fields.description} />
      </fieldset>
      <Alert>{message}</Alert>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" variant="bronze" disabled={saving}>
          {saving ? 'Saving…' : isNew ? 'Create Project' : 'Save changes'}
        </Button>
      </div>
    </form>
  )
}

function Section({ title, children }) {
  return (
    <section>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-bronze-deep">{title}</h3>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  )
}

function CoverPicker({ project, cover, setCover, setError }) {
  const inputRef = useRef(null)
  const [preparing, setPreparing] = useState(false)
  const showExisting = project.hasCover && !cover.file && !cover.remove

  const choose = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setPreparing(true)
    try {
      const blob = await prepareCoverImage(file)
      setCover({ file: blob, preview: URL.createObjectURL(blob), remove: false })
    } catch (err) {
      setError({ message: err.message })
    } finally {
      setPreparing(false)
    }
  }

  return (
    <section>
      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-bronze-deep">Project image</h3>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="h-32 w-full shrink-0 overflow-hidden rounded-xl border border-line sm:w-52">
          {cover.preview ? (
            <img src={cover.preview} alt="New cover preview" className="size-full object-cover" />
          ) : showExisting ? (
            <ProjectCover project={project} className="size-full rounded-none" />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-1 bg-ivory text-xs text-muted">
              <Icon name="image" size={28} className="text-bronze/70" />
              No image
            </div>
          )}
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" icon="upload" onClick={() => inputRef.current?.click()} disabled={preparing}>
              {preparing ? 'Preparing…' : cover.preview || showExisting ? 'Change image' : 'Upload image'}
            </Button>
            {(cover.preview || showExisting) && (
              <Button variant="ghost" size="sm" icon="trash" onClick={() => setCover({ file: null, preview: null, remove: true })}>
                Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-muted">JPG, PNG or WebP. Large photos are resized automatically.</p>
          <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} className="sr-only" tabIndex={-1} aria-label="Project image" />
        </div>
      </div>
    </section>
  )
}

/** Team chosen while creating a project: person + project role (defaults to the person's usual role). */
function TeamPicker({ team, setTeam }) {
  const { user: me } = useSession()
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(search), 300)
    return () => clearTimeout(timer)
  }, [search])
  const people = useAsync(() => listUserOptions(debounced), debounced)
  const roles = useAsync(() => listRoles('project'))
  const chosen = new Set(team.map((m) => m.user.id))
  const candidates = (people.data ?? []).filter((u) => !chosen.has(u.id) && u.id !== me?.id)

  const add = (event) => {
    const user = candidates.find((u) => u.id === event.target.value)
    if (!user) return
    setTeam((list) => [...list, { user, roleId: user.defaultProjectRole?.id ?? '' }])
    setSearch('')
  }

  return (
    <section>
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-bronze-deep">Team</h3>
      <p className="mb-3 text-xs text-muted">Each person sees this project and works on it according to their project role.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-chocolate">Find a person</span>
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, e-mail or username" className={cn(INPUT, 'mt-1.5')} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-chocolate">Add to team</span>
          <select value="" onChange={add} className={cn(INPUT, 'mt-1.5 pr-8')} disabled={!candidates.length}>
            <option value="">{people.isLoading ? 'Loading…' : candidates.length ? `Choose (${candidates.length})…` : 'No matching people'}</option>
            {candidates.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} · {u.email}
              </option>
            ))}
          </select>
        </label>
      </div>
      {team.length > 0 && (
        <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
          {team.map((m, index) => (
            <li key={m.user.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-chocolate">{m.user.name}</p>
                <p className="truncate text-xs text-muted">{m.user.designation || m.user.email}</p>
              </div>
              <div className="flex items-center gap-2">
                <label className="sr-only" htmlFor={`team-role-${m.user.id}`}>
                  Project role for {m.user.name}
                </label>
                <select
                  id={`team-role-${m.user.id}`}
                  value={m.roleId}
                  onChange={(e) => setTeam((list) => list.map((x, i) => (i === index ? { ...x, roleId: e.target.value } : x)))}
                  className={cn(INPUT, 'min-h-10 pr-8 sm:w-48')}
                >
                  <option value="">No project role</option>
                  {(roles.data ?? []).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <IconButton icon="close" label={`Remove ${m.user.name}`} onClick={() => setTeam((list) => list.filter((_, i) => i !== index))} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
