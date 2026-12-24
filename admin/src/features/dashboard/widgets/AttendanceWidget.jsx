import AsyncContent from '../../../components/ui/AsyncContent'
import WidgetCard from '../../../components/ui/WidgetCard'
import { useAsync } from '../../../hooks/useAsync'
import { useNow } from '../../../hooks/useNow'
import { listAttendance } from '../../../services/attendance.service'
import { ATTENDANCE_COUNTS } from '../../attendance/attendanceCounts'
import { formatTime } from '../../attendance/attendanceDisplay'
import { useProjectScope } from '../../projects/projectScopeContext'

/** Who has marked attendance today. Refreshes every minute, so check-ins appear on their own. */
export default function AttendanceWidget({ className }) {
  const { projectId } = useProjectScope()
  const minute = Math.floor(useNow() / 60000)
  const state = useAsync(
    () => listAttendance({ projectId: projectId === 'all' ? undefined : projectId, status: 'present', limit: 6 }),
    `${projectId}|${minute}`,
  )
  return (
    <WidgetCard icon="calendar-clock" title="Today's Attendance" subtitle="Marked by employees themselves." action={{ label: 'View all', to: '/manpower' }} className={className}>
      <AsyncContent state={state} isEmpty={(d) => !d?.meta.counts.total} empty={{ icon: 'users', title: 'No employees mark attendance yet', message: 'Add Site Team members to a project, or switch it on in Users & Access.' }}>
        {({ data, meta }) => (
          <div className="grid gap-5 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <dl className="grid grid-cols-2 gap-3 self-start">
              {ATTENDANCE_COUNTS.slice(0, 4).map(({ key, label }) => (
                <div key={key} className="rounded-xl bg-ivory px-4 py-3">
                  <dt className="text-sm text-muted">{label}</dt>
                  <dd className="text-2xl font-semibold tabular-nums text-chocolate">{meta.counts[key]}</dd>
                </div>
              ))}
            </dl>
            {data.length ? (
              <ul className="divide-y divide-line">
                {data.map((r) => (
                  <li key={r.user.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-chocolate">{r.user.name}</span>
                      <span className="block truncate text-xs text-muted">{r.project.name}</span>
                    </span>
                    <span className="shrink-0 text-sm tabular-nums text-charcoal">
                      {formatTime(r.checkInAt, r.timezone)} – {r.checkOutAt ? formatTime(r.checkOutAt, r.timezone) : 'working'}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="self-center text-center text-sm text-muted">No one has checked in yet today.</p>
            )}
          </div>
        )}
      </AsyncContent>
    </WidgetCard>
  )
}
