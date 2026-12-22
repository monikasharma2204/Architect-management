import { useState } from 'react'
import { SelectField, TextAreaField, TextField } from '../../components/form/Field'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Modal from '../../components/ui/Modal'
import Pagination from '../../components/ui/Pagination'
import { SkeletonRows } from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toastContext'
import Icon from '../../components/icons/Icon'
import { useAsync } from '../../hooks/useAsync'
import { acknowledgeTransmittal, cancelTransmittal, createTransmittal, issueTransmittal, listDrawings, listTransmittals } from '../../services/drawings.service'
import { listMembers } from '../../services/projects.service'
import { formatDate } from '../../utils/date'
import { downloadRevision, viewRevision } from './fileAccess'

const PURPOSES = {
  for_construction: 'For construction',
  for_information: 'For information',
  for_approval: 'For approval',
  for_coordination: 'For coordination',
  for_tender: 'For tender',
  for_record: 'For record',
}
const STATUS = {
  draft: { label: 'Draft', tone: 'neutral' },
  issued: { label: 'Issued', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
}

/**
 * Transmittals: which exact drawing versions were sent to whom, when and why.
 * People who can transmit see all; others see the issued ones addressed to them.
 */
export default function TransmittalsPanel({ project, canCreate }) {
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [creating, setCreating] = useState(false)
  const [cancelling, setCancelling] = useState(null)
  const [error, setError] = useState(null)
  const { notify } = useToast()
  const list = useAsync(() => listTransmittals(project.id, { page }), `${project.id}|${page}|${version}`)
  const refresh = () => setVersion((v) => v + 1)
  const rows = list.data?.data ?? []

  const run = (fn, message) => async () => {
    setError(null)
    try {
      await fn()
      if (message) notify(message)
      refresh()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">A record of the exact drawing versions sent to each person, with the date and purpose.</p>
        {canCreate && (
          <Button icon="plus" variant="outline" onClick={() => setCreating(true)}>
            New Transmittal
          </Button>
        )}
      </div>
      {error && <Alert className="mt-3">{error}</Alert>}

      <div className="mt-4">
        {list.error ? (
          <ErrorState message={list.error.message} onRetry={list.reload} />
        ) : !list.data ? (
          <SkeletonRows rows={3} />
        ) : rows.length ? (
          <ul className="space-y-3">
            {rows.map((t) => (
              <li key={t.id}>
                <details className="group rounded-xl border border-line bg-white open:border-line-strong">
                  <summary className="flex min-h-14 cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 rounded-xl px-4 py-3 hover:bg-ivory/60 focus-visible:outline-2 focus-visible:outline-bronze">
                    <Icon name="chevron-right" size={18} className="shrink-0 text-muted transition-transform group-open:rotate-90" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-chocolate">{t.number ?? 'Draft'}</span>
                      <span className="block truncate text-sm text-charcoal">{t.subject}</span>
                    </span>
                    <span className="text-sm text-muted">{PURPOSES[t.purpose] ?? t.purpose}</span>
                    <span className="text-sm text-muted">
                      {t.items.length} drawing{t.items.length === 1 ? '' : 's'}
                    </span>
                    <span className="text-sm text-muted">{t.issuedAt ? formatDate(t.issuedAt) : '—'}</span>
                    <Badge tone={STATUS[t.status].tone}>{STATUS[t.status].label}</Badge>
                  </summary>
                  <div className="space-y-4 border-t border-line px-4 py-4">
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Drawings</h4>
                      <ul className="mt-2 divide-y divide-line">
                        {t.items.map((item) => (
                          <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
                            <span className="min-w-0 flex-1 text-sm">
                              <span className="font-medium text-chocolate">{item.document.docNumber}</span> – {item.document.title}
                              <span className="block text-xs text-muted">
                                {item.document.discipline ?? ''} · Version {item.revision.revisionLabel}
                                {item.revision.issueStatus ? ` · ${item.revision.issueStatus.name}` : ''}
                                {!item.revision.isCurrentGfc && item.revision.status === 'superseded' && ' · since superseded'}
                              </span>
                            </span>
                            {item.revision.canOpen && (
                              <span className="flex gap-2">
                                <Button size="sm" variant="outline" icon="eye" onClick={run(() => viewRevision(item.revision.id))}>
                                  View
                                </Button>
                                <Button size="sm" variant="outline" icon="download" onClick={run(() => downloadRevision(item.revision.id))}>
                                  Download
                                </Button>
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">Sent to</h4>
                      <ul className="mt-2 space-y-1 text-sm text-charcoal">
                        {t.recipients.map((r) => (
                          <li key={r.id} className="flex flex-wrap items-center gap-2">
                            {r.user?.name ?? r.name}
                            {r.company && <span className="text-muted">({r.company})</span>}
                            {r.acknowledgedAt && <Badge tone="success">Received {formatDate(r.acknowledgedAt)}</Badge>}
                          </li>
                        ))}
                      </ul>
                    </div>
                    {t.remarks && <p className="whitespace-pre-line text-sm text-charcoal">{t.remarks}</p>}
                    {t.cancelReason && <Alert tone="warning">Cancelled: {t.cancelReason}</Alert>}
                    <p className="text-xs text-muted">
                      Created by {t.createdBy?.name ?? '—'} on {formatDate(t.createdAt)}
                      {t.issuedBy && ` · issued by ${t.issuedBy.name}`}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {t.canManage && t.status === 'draft' && (
                        <Button size="sm" icon="file-check" onClick={run(() => issueTransmittal(t.id), 'Transmittal issued.')}>
                          Issue now
                        </Button>
                      )}
                      {t.canManage && t.status !== 'cancelled' && (
                        <Button size="sm" variant="ghost" icon="close" onClick={() => setCancelling(t)}>
                          Cancel transmittal
                        </Button>
                      )}
                      {t.status === 'issued' && t.recipients.some((r) => r.user && !r.acknowledgedAt) && !t.canManage && (
                        <Button size="sm" variant="outline" icon="check-circle" onClick={run(() => acknowledgeTransmittal(t.id), 'Marked as received.')}>
                          Mark as received
                        </Button>
                      )}
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon="file-check"
            title="No transmittals yet"
            message={canCreate ? 'Create a transmittal to record which drawings were issued to whom.' : 'Transmittals sent to you will appear here.'}
          />
        )}
        {list.data && <Pagination meta={list.data.meta} onPage={setPage} />}
      </div>

      <Modal open={creating} title="New transmittal" size="lg" onClose={() => setCreating(false)}>
        {creating && (
          <TransmittalForm
            project={project}
            onClose={() => setCreating(false)}
            onDone={(message) => {
              setCreating(false)
              notify(message)
              refresh()
            }}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={Boolean(cancelling)}
        title="Cancel this transmittal?"
        message="It stays on record, marked as cancelled, with your reason."
        confirmLabel="Cancel transmittal"
        tone="danger"
        withReason
        reasonLabel="Reason"
        onConfirm={async (reason) => {
          if (!reason || reason.length < 5) throw new Error('Please give a reason (at least 5 characters).')
          await cancelTransmittal(cancelling.id, reason)
          notify('Transmittal cancelled.')
          refresh()
        }}
        onClose={() => setCancelling(null)}
      />
    </Card>
  )
}

function TransmittalForm({ project, onClose, onDone }) {
  const [form, setForm] = useState({ subject: '', purpose: 'for_construction', remarks: '' })
  const [chosen, setChosen] = useState([])
  const [memberIds, setMemberIds] = useState([])
  const [others, setOthers] = useState([{ name: '', company: '' }])
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const forConstruction = form.purpose === 'for_construction'
  const drawings = useAsync(() => listDrawings(project.id, { scope: forConstruction ? 'register' : 'all', limit: 100 }), `${project.id}|${forConstruction}`)
  const members = useAsync(() => listMembers(project.id), project.id)
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))
  const sendable = (drawings.data?.data ?? []).filter((d) => (forConstruction ? d.currentGfc : d.currentGfc || d.latest?.status === 'issued'))
  const toggle = (list, setList, id) => setList(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

  const submit = (issue) => async () => {
    const recipients = [...memberIds.map((userId) => ({ userId })), ...others.filter((o) => o.name.trim()).map((o) => ({ name: o.name.trim(), company: o.company.trim() || undefined }))]
    if (form.subject.trim().length < 3) return setError('Enter a subject.')
    if (!chosen.length) return setError('Choose at least one drawing.')
    if (!recipients.length) return setError('Add at least one recipient.')
    setBusy(true)
    setError(null)
    try {
      const result = await createTransmittal(project.id, {
        subject: form.subject.trim(),
        purpose: form.purpose,
        remarks: form.remarks.trim() || undefined,
        items: chosen.map((documentId) => ({ documentId })),
        recipients,
        issue,
      })
      onDone(issue ? `Transmittal ${result.number} issued.` : 'Transmittal saved as a draft.')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
    return undefined
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Subject" value={form.subject} onChange={set('subject')} maxLength={200} required hint="For example Ground floor GFC set" />
        <SelectField
          label="Purpose"
          value={form.purpose}
          onChange={(e) => {
            set('purpose')(e)
            setChosen([])
          }}
          options={Object.entries(PURPOSES).map(([value, label]) => ({ value, label }))}
          hint={forConstruction ? 'Only current GFC versions can be sent for construction.' : 'The latest issued version of each drawing is sent.'}
        />
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-chocolate">Drawings to send</legend>
        <div className="mt-2 max-h-64 overflow-y-auto rounded-lg border border-line">
          {drawings.error ? (
            <ErrorState message={drawings.error.message} onRetry={drawings.reload} />
          ) : !drawings.data ? (
            <SkeletonRows rows={3} />
          ) : sendable.length ? (
            <ul className="divide-y divide-line">
              {sendable.map((d) => {
                const rev = forConstruction ? d.currentGfc : (d.latest?.status === 'issued' ? d.latest : d.currentGfc)
                return (
                  <li key={d.id}>
                    <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-ivory">
                      <input type="checkbox" className="size-4 accent-chocolate" checked={chosen.includes(d.id)} onChange={() => toggle(chosen, setChosen, d.id)} />
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="font-medium text-chocolate">{d.docNumber}</span> – {d.title}
                      </span>
                      <span className="shrink-0 text-xs text-muted">{rev?.revisionLabel}</span>
                    </label>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="p-4 text-sm text-muted">{forConstruction ? 'No drawings have a current GFC version yet.' : 'No issued drawings yet.'}</p>
          )}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-chocolate">Send to</legend>
        <div className="mt-2 grid gap-1 sm:grid-cols-2">
          {(members.data ?? []).map((m) => (
            <label key={m.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-ivory">
              <input type="checkbox" className="size-4 accent-chocolate" checked={memberIds.includes(m.user.id)} onChange={() => toggle(memberIds, setMemberIds, m.user.id)} />
              <span className="text-sm text-charcoal">
                {m.user.name}
                {m.role && <span className="text-muted"> · {m.role.name}</span>}
              </span>
            </label>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Someone outside the app (optional)</p>
        {others.map((o, i) => (
          <div key={i} className="mt-2 grid gap-3 sm:grid-cols-2">
            <TextField label="Name" value={o.name} onChange={(e) => setOthers(others.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} maxLength={120} />
            <TextField label="Company" value={o.company} onChange={(e) => setOthers(others.map((x, j) => (j === i ? { ...x, company: e.target.value } : x)))} maxLength={120} />
          </div>
        ))}
        <Button size="sm" variant="ghost" icon="plus" className="mt-2" onClick={() => setOthers([...others, { name: '', company: '' }])}>
          Add another person
        </Button>
      </fieldset>

      <TextAreaField label="Remarks (optional)" value={form.remarks} onChange={set('remarks')} maxLength={2000} />
      <Alert>{error}</Alert>
      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-4">
        <Button variant="outline" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button variant="outline" onClick={submit(false)} disabled={busy}>
          Save as draft
        </Button>
        <Button icon="file-check" onClick={submit(true)} disabled={busy}>
          {busy ? 'Please wait…' : 'Issue now'}
        </Button>
      </div>
    </div>
  )
}
