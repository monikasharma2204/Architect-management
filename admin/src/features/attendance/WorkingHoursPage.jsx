import { useState } from 'react'
import { TextField } from '../../components/form/Field'
import { formErrors } from '../../components/form/formUtils'
import Alert from '../../components/ui/Alert'
import AsyncContent from '../../components/ui/AsyncContent'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Modal from '../../components/ui/Modal'
import SectionHeader from '../../components/ui/SectionHeader'
import { useToast } from '../../components/ui/toastContext'
import { useAsync } from '../../hooks/useAsync'
import { clearProjectPolicy, getPolicies, saveDefaultPolicy, saveProjectPolicy } from '../../services/attendance.service'
import { cn } from '../../utils/cn'
import { useSession } from '../auth/sessionContext'
import AttendanceTabs from './AttendanceTabs'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const clock = (time) => new Date(`2000-01-01T${time}:00Z`).toLocaleTimeString('en-IN', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit', hour12: true }).toUpperCase()

/** Working hours: the company default, and projects that differ from it. */
export default function WorkingHoursPage() {
  const { canGlobally } = useSession()
  const { notify } = useToast()
  const state = useAsync(getPolicies)
  const [editing, setEditing] = useState(null) // { project?, policy }
  // The company default needs the company-wide permission, not just one project's.
  const canDefault = canGlobally('manpower.settings')

  return (
    <div className="space-y-6">
      <AttendanceTabs />
      <AsyncContent state={state}>
        {(data) => (
          <>
            <Card className="bg-white p-4 sm:p-5">
              <SectionHeader icon="clock" title="Company default" subtitle="Used on every project that has no hours of its own." />
              <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <Hours policy={data.default} />
                {canDefault && (
                  <Button variant="outline" icon="edit" onClick={() => setEditing({ policy: data.default })}>
                    Change
                  </Button>
                )}
              </div>
            </Card>
            <Card className="bg-white p-4 sm:p-5">
              <SectionHeader icon="projects" title="Projects" subtitle="Give a project its own hours when it works differently." />
              <ul className="mt-3 divide-y divide-line">
                {data.projects.map((project) => (
                  <li key={project.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-base font-semibold text-chocolate">
                        {project.name} {project.policy ? <Badge tone="bronze">Own hours</Badge> : <Badge>Company default</Badge>}
                      </p>
                      {project.policy && <div className="mt-2"><Hours policy={project.policy} /></div>}
                    </div>
                    <div className="flex shrink-0 gap-2">
                      {project.policy && (
                        <Button
                          variant="ghost"
                          onClick={async () => {
                            try {
                              await clearProjectPolicy(project.id)
                              notify(`${project.name} uses the company default again`)
                              state.reload()
                            } catch (error) {
                              notify(error.message, 'error')
                            }
                          }}
                        >
                          Use default
                        </Button>
                      )}
                      <Button variant="outline" icon="edit" onClick={() => setEditing({ project, policy: project.policy ?? data.default })}>
                        {project.policy ? 'Change' : 'Set own hours'}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          </>
        )}
      </AsyncContent>
      <Modal open={Boolean(editing)} title={editing?.project ? editing.project.name : 'Company default'} subtitle="Working hours for attendance" onClose={() => setEditing(null)}>
        {editing && (
          <PolicyForm
            {...editing}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null)
              notify('Working hours saved')
              state.reload()
            }}
          />
        )}
      </Modal>
    </div>
  )
}

function Hours({ policy }) {
  const off = policy.weeklyHolidays.map((d) => DAYS[d]).join(', ')
  return (
    <p className="text-sm text-charcoal">
      <strong className="font-semibold text-chocolate">
        {clock(policy.startTime)} – {clock(policy.endTime)}
      </strong>
      <span className="text-muted">
        {' '}· absent after {clock(policy.absentCutoff)} · {policy.graceMinutes} min grace · {off ? `${off} off` : 'no weekly holiday'} · {policy.timezone}
      </span>
    </p>
  )
}

function PolicyForm({ project, policy, onClose, onSaved }) {
  const [values, setValues] = useState({ ...policy, graceMinutes: String(policy.graceMinutes) })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const { fields, message } = formErrors(error)
  const set = (name) => (event) => setValues((v) => ({ ...v, [name]: event.target.value }))
  const toggle = (day) => setValues((v) => ({ ...v, weeklyHolidays: v.weeklyHolidays.includes(day) ? v.weeklyHolidays.filter((d) => d !== day) : [...v.weeklyHolidays, day] }))

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const { startTime, endTime, absentCutoff, weeklyHolidays, timezone } = values
    const body = { startTime, endTime, absentCutoff, weeklyHolidays, timezone: timezone.trim(), graceMinutes: Number(values.graceMinutes) }
    try {
      await (project ? saveProjectPolicy(project.id, body) : saveDefaultPolicy(body))
      onSaved()
    } catch (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Work starts" type="time" required value={values.startTime} onChange={set('startTime')} error={fields.startTime} />
        <TextField label="Work ends" type="time" required value={values.endTime} onChange={set('endTime')} error={fields.endTime} />
        <TextField label="Absent after" type="time" required value={values.absentCutoff} onChange={set('absentCutoff')} error={fields.absentCutoff} hint="Until then a person shows as Not marked." />
        <TextField label="Grace period (minutes)" type="number" min="0" max="240" required value={values.graceMinutes} onChange={set('graceMinutes')} error={fields.graceMinutes} hint="Later than this after the start shows as Late." />
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-chocolate">Weekly holidays</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {DAYS.map((name, day) => {
            const on = values.weeklyHolidays.includes(day)
            return (
              <button
                key={name}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(day)}
                className={cn('min-h-11 min-w-13 rounded-lg border px-3 text-sm font-medium', on ? 'border-chocolate bg-chocolate text-ivory' : 'border-line-strong bg-white text-chocolate hover:bg-cream/60')}
              >
                {name}
              </button>
            )
          })}
        </div>
        {fields.weeklyHolidays && <p className="mt-1 text-xs text-danger">{fields.weeklyHolidays}</p>}
      </fieldset>
      <TextField label="Timezone" required value={values.timezone} onChange={set('timezone')} error={fields.timezone} hint="For India: Asia/Kolkata" />
      <Alert>{message}</Alert>
      <div className="flex justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  )
}
