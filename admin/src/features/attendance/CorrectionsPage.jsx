import { useState } from 'react'
import AsyncContent from '../../components/ui/AsyncContent'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import Pagination from '../../components/ui/Pagination'
import { useToast } from '../../components/ui/toastContext'
import { useAsync } from '../../hooks/useAsync'
import { approveCorrection, listCorrections, rejectCorrection } from '../../services/attendance.service'
import { useProjectScope } from '../projects/projectScopeContext'
import { formatDay, formatTime } from './attendanceDisplay'
import AttendanceTabs from './AttendanceTabs'

const FILTERS = [
  { value: 'pending', label: 'Waiting' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
]

/** Employees' requests to correct a day. Approving changes the times; both decisions are kept in the audit log. */
export default function CorrectionsPage() {
  const { projectId } = useProjectScope()
  const { notify } = useToast()
  const [status, setStatus] = useState('pending')
  const [page, setPage] = useState(1)
  const [deciding, setDeciding] = useState(null) // { request, approve }
  const query = { status, page, projectId: projectId === 'all' ? undefined : projectId }
  const state = useAsync(() => listCorrections(query), JSON.stringify(query))

  return (
    <div className="space-y-6">
      <AttendanceTabs />
      <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button key={f.value} variant={status === f.value ? 'primary' : 'outline'} aria-pressed={status === f.value} onClick={() => { setStatus(f.value); setPage(1) }}>
            {f.label}
          </Button>
        ))}
      </div>
      <Card className="bg-white p-4 sm:p-5">
        <AsyncContent state={state} isEmpty={(d) => !d?.data.length} empty={{ icon: 'check-circle', title: status === 'pending' ? 'No requests waiting' : 'Nothing here' }}>
          {({ data }) => (
            <ul className="divide-y divide-line">
              {data.map((c) => {
                const range = (from, to) => `${formatTime(from, c.timezone)} – ${formatTime(to, c.timezone)}`
                const before = c.status === 'pending' ? c.current : c.previousCheckInAt && { checkInAt: c.previousCheckInAt, checkOutAt: c.previousCheckOutAt }
                return (
                  <li key={c.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 lg:flex-row lg:items-center">
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-semibold text-chocolate">
                        {c.user.name} <span className="text-sm font-normal text-muted">· {formatDay(c.date)} · {c.project.name}</span>
                      </p>
                      <p className="mt-1 text-sm tabular-nums">
                        <span className="text-muted">{before ? range(before.checkInAt, before.checkOutAt) : 'Not marked'}</span>
                        <span className="mx-2 text-muted">→</span>
                        <strong className="font-semibold text-chocolate">{range(c.requestedCheckInAt, c.requestedCheckOutAt)}</strong>
                      </p>
                      <p className="mt-1 text-sm text-charcoal">“{c.reason}”</p>
                      {c.decidedBy && <p className="mt-1 text-xs text-muted">Decided by {c.decidedBy.name}{c.decisionNote && `: ${c.decisionNote}`}</p>}
                    </div>
                    {c.canDecide ? (
                      <div className="flex shrink-0 gap-2">
                        <Button icon="check-circle" onClick={() => setDeciding({ request: c, approve: true })}>Approve</Button>
                        <Button variant="outline" icon="close" onClick={() => setDeciding({ request: c, approve: false })}>Reject</Button>
                      </div>
                    ) : (
                      c.status === 'pending' && <Badge>Another administrator must decide</Badge>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </AsyncContent>
        <Pagination meta={state.data?.meta} onPage={setPage} />
      </Card>
      <ConfirmDialog
        key={deciding ? `${deciding.request.id}${deciding.approve}` : 'none'}
        open={Boolean(deciding)}
        title={deciding?.approve ? 'Approve this correction?' : 'Reject this correction?'}
        message={deciding && `${deciding.request.user.name}, ${formatDay(deciding.request.date)}`}
        confirmLabel={deciding?.approve ? 'Approve' : 'Reject'}
        tone={deciding?.approve ? 'primary' : 'danger'}
        withReason
        reasonLabel={deciding?.approve ? 'Note (optional)' : 'Reason (required, the employee sees it)'}
        onClose={() => setDeciding(null)}
        onConfirm={async (note) => {
          if (!deciding.approve && (note ?? '').length < 5) throw new Error('Please write a short reason')
          await (deciding.approve ? approveCorrection : rejectCorrection)(deciding.request.id, note)
          notify(deciding.approve ? 'Correction approved' : 'Correction rejected')
          state.reload()
        }}
      />
    </div>
  )
}
