import { useState } from 'react'
import Avatar from '../../components/ui/Avatar'
import AsyncContent from '../../components/ui/AsyncContent'
import Badge from '../../components/ui/Badge'
import Card from '../../components/ui/Card'
import DataTable from '../../components/ui/DataTable'
import Pagination from '../../components/ui/Pagination'
import SearchInput from '../../components/ui/SearchInput'
import { INPUT } from '../../components/form/formUtils'
import { useAsync } from '../../hooks/useAsync'
import { useNow } from '../../hooks/useNow'
import { STRINGS } from '../../i18n/strings'
import { listAttendance } from '../../services/attendance.service'
import { cn } from '../../utils/cn'
import { useProjectScope } from '../projects/projectScopeContext'
import { DAY_TONE, formatDay, formatTime, shortHours } from './attendanceDisplay'
import AttendanceTabs from './AttendanceTabs'
import { ATTENDANCE_COUNTS } from './attendanceCounts'

const label = (status) => (status === 'elsewhere' ? 'At another project' : STRINGS.en[`day.${status}`])

const COLUMNS = [
  {
    key: 'person',
    header: 'Employee',
    primary: true,
    render: (r) => (
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={r.user.name} src={r.user.avatarUrl} size="sm" />
        <div className="min-w-0">
          <p className="truncate font-medium text-chocolate">{r.user.name}</p>
          <p className="truncate text-xs text-muted">{r.user.designation || '—'}</p>
        </div>
      </div>
    ),
  },
  { key: 'project', header: 'Project', render: (r) => r.project?.name ?? (r.status === 'elsewhere' ? '—' : r.projects.map((p) => p.name).join(', ')) },
  {
    key: 'status',
    header: 'Status',
    render: (r) => (
      <span className="flex flex-wrap gap-1">
        <Badge tone={DAY_TONE[r.status]}>{label(r.status)}</Badge>
        {r.isLate && <Badge tone="warning">Late</Badge>}
        {r.isCorrected && <Badge>Corrected</Badge>}
      </span>
    ),
  },
  { key: 'in', header: 'Check in', render: (r) => <span className="tabular-nums">{formatTime(r.checkInAt, r.timezone)}</span> },
  { key: 'out', header: 'Check out', render: (r) => <span className="tabular-nums">{formatTime(r.checkOutAt, r.timezone)}</span> },
  { key: 'hours', header: 'Hours', render: (r) => <span className="tabular-nums">{shortHours(r.workedMinutes)}</span> },
]

/** Employees' attendance for one day, on the project chosen in the header. Refreshes every minute. */
export default function TeamAttendancePage() {
  const { projectId } = useProjectScope()
  const [date, setDate] = useState('')
  const [status, setStatus] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const minute = Math.floor(useNow() / 60000)
  const query = { date, status, search, page, projectId: projectId === 'all' ? undefined : projectId }
  const state = useAsync(() => listAttendance(query), JSON.stringify([query, minute]))
  const meta = state.data?.meta
  const change = (setter) => (value) => {
    setter(value)
    setPage(1)
  }

  return (
    <div className="space-y-6">
      <AttendanceTabs />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {ATTENDANCE_COUNTS.map(({ key, status: value, label: text }) => (
          <button
            key={key}
            type="button"
            aria-pressed={status === value}
            onClick={() => change(setStatus)(value)}
            className={cn('rounded-2xl border bg-white px-4 py-3 text-left shadow-card transition-colors', status === value ? 'border-bronze-deep' : 'border-line hover:border-bronze')}
          >
            <span className="block text-sm text-muted">{text}</span>
            <span className="block text-2xl font-semibold tabular-nums text-chocolate">{meta ? meta.counts[key] : '–'}</span>
          </button>
        ))}
      </div>
      <Card className="bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={change(setSearch)} placeholder="Search by name or designation" className="flex-1" />
          <label className="flex items-center gap-2 text-sm text-muted">
            Date
            <input type="date" value={date || meta?.date || ''} onChange={(event) => change(setDate)(event.target.value)} className={cn(INPUT, 'sm:w-44')} />
          </label>
        </div>
        {meta && <p className="mt-4 text-sm font-medium text-chocolate">{formatDay(meta.date, 'en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>}
        <div className="mt-2">
          <AsyncContent
            state={state}
            isEmpty={(d) => !d?.data.length}
            empty={{ icon: 'users', title: 'No one to show', message: 'People appear here when attendance is on for their project role or their account (Users & Access).' }}
          >
            {({ data }) => <DataTable caption="Employee attendance" columns={COLUMNS} rows={data} rowKey={(r) => r.user.id} />}
          </AsyncContent>
          <Pagination meta={meta} onPage={setPage} />
        </div>
      </Card>
    </div>
  )
}
