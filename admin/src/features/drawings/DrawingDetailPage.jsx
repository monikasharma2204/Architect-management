import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ActionMenu from '../../components/ui/ActionMenu'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import ErrorState from '../../components/ui/ErrorState'
import { SkeletonRows } from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toastContext'
import Icon from '../../components/icons/Icon'
import { useAsync } from '../../hooks/useAsync'
import { useNow } from '../../hooks/useNow'
import { getDrawing, getDrawingAccess, getDrawingSettings } from '../../services/drawings.service'
import { getStorageStatus } from '../../services/storage.service'
import { formatDate, relativeTime } from '../../utils/date'
import { fileSize } from '../../utils/fileSize'
import DrawingStatusBadge from './DrawingStatusBadge'
import LifecycleDialogs from './LifecycleDialogs'
import { downloadRevision, viewRevision } from './fileAccess'
import { DecisionDialog } from './ReviewDialogs'
import { DONE_TEXT } from './reviewText'
import { canStore } from './storageTargets'
import UploadDrawingDialog from './UploadDrawingDialog'
import { useUploads } from './uploadsContext'

/**
 * One drawing: the current GFC first and clearly marked, then every version this person may see
 * with the reviewer's comments, then (for reviewers) the activity. The Server decides what is listed
 * and which files may be opened.
 */
export default function DrawingDetailPage() {
  const { documentId } = useParams()
  const { version } = useUploads()
  const [changed, setChanged] = useState(0)
  const drawing = useAsync(() => getDrawing(documentId), `${documentId}|${version}|${changed}`)

  if (drawing.error) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Card>
          <ErrorState
            message={drawing.error.status === 404 ? 'This drawing does not exist, or you do not have access to it.' : drawing.error.message}
            onRetry={drawing.error.status === 404 ? undefined : drawing.reload}
          />
        </Card>
      </div>
    )
  }
  if (!drawing.data) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Card className="p-6">
          <SkeletonRows rows={5} />
        </Card>
      </div>
    )
  }
  return <DrawingView key={drawing.data.id} d={drawing.data} onChanged={() => setChanged((n) => n + 1)} />
}

function DrawingView({ d, onChanged }) {
  const { notify } = useToast()
  const [error, setError] = useState(null)
  const [deciding, setDeciding] = useState(null) // { mode, item }
  const [uploading, setUploading] = useState(false)
  const [lifecycle, setLifecycle] = useState(null)
  const isDocument = d.kind === 'document'
  const canUpload = d.actions.uploadRevision
  const storage = useAsync(() => (canUpload ? getStorageStatus(d.project.id) : null), `${d.project.id}|${canUpload}`)
  const settings = useAsync(() => (canUpload ? getDrawingSettings() : null), canUpload)
  const access = useAsync(() => (canUpload ? getDrawingAccess(d.project.id) : null), `${d.project.id}|${canUpload}`)
  const uploadReady = canUpload && canStore(storage.data) && settings.data && access.data

  const open = (fn, id) => async () => {
    setError(null)
    try {
      await fn(id)
    } catch (err) {
      setError(err.message)
    }
  }
  const decide = (mode, revision) =>
    setDeciding({ mode, item: { ...revision, document: { docNumber: d.docNumber, title: d.title, currentGfcRevision: d.currentGfc } } })
  const pending = d.revisions.filter((r) => r.canDecide).length

  return (
    <div className="space-y-6">
      <BackLink />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-muted">
            <span className="font-medium text-chocolate">{d.project.code}</span> · {d.project.name}
          </p>
          <h1 className="mt-1 text-3xl leading-tight sm:text-4xl">
            {d.docNumber && (
              <>
                {d.docNumber} <span className="text-bronze-deep">·</span>{' '}
              </>
            )}
            {d.title}
          </h1>
          <p className="mt-1 text-sm text-muted sm:text-base">
            {isDocument ? 'Document' : (d.discipline?.name ?? 'No discipline')}
            {isDocument && d.discipline && ` · ${d.discipline.name}`}
            {d.level && ` · ${d.level}`}
            {d.folder && ` · Folder: ${d.folder.name}`}
          </p>
          {(d.linkedDocument || d.task) && (
            <p className="mt-1 text-sm text-muted">
              About:{' '}
              {d.linkedDocument && (
                <Link to={`/drawings/${d.linkedDocument.id}`} className="font-medium text-chocolate underline">
                  {[d.linkedDocument.docNumber, d.linkedDocument.title].filter(Boolean).join(' – ')}
                </Link>
              )}
              {d.task && `${d.linkedDocument ? ' · ' : ''}Task: ${d.task.title}`}
            </p>
          )}
          {d.description && <p className="mt-2 max-w-2xl whitespace-pre-line text-sm text-charcoal">{d.description}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canUpload && (
            <Button icon="upload" onClick={() => setUploading(true)} disabled={!uploadReady}>
              Upload new version
            </Button>
          )}
          <ActionMenu
            label="More actions"
            items={[
              d.actions.archive && { label: 'Archive', icon: 'archive', onClick: () => setLifecycle({ type: 'archive', doc: d }) },
              d.actions.restore && { label: 'Restore', icon: 'refresh', onClick: () => setLifecycle({ type: 'restore', doc: d }) },
              d.actions.delete && { label: 'Move to Trash', icon: 'trash', tone: 'danger', onClick: () => setLifecycle({ type: 'trash', doc: d }) },
              d.actions.recover && { label: 'Recover from Trash', icon: 'refresh', onClick: () => setLifecycle({ type: 'recover', doc: d }) },
            ]}
          />
        </div>
      </div>

      {d.status === 'archived' && (
        <Alert tone="warning" icon="archive">
          Archived {formatDate(d.archivedAt)}
          {d.archivedBy && ` by ${d.archivedBy.name}`}
          {d.archiveReason && `: “${d.archiveReason}”`}. It is hidden from the project team and kept for the record.
        </Alert>
      )}
      {d.status === 'deleted' && (
        <Alert tone="danger" icon="trash">
          Moved to Trash {formatDate(d.deletedAt)}
          {d.deletedBy && ` by ${d.deletedBy.name}`}
          {d.deleteReason && `: “${d.deleteReason}”`}.{' '}
          {new Date(d.recoverableUntil) > new Date()
            ? `The files can be recovered from the project’s Google Drive Trash until about ${formatDate(d.recoverableUntil)}.`
            : 'It has been in the Trash for over 30 days, so Google may have removed the files. The history below is kept.'}
        </Alert>
      )}
      {canUpload && storage.data && !canStore(storage.data) && (
        <Alert tone="info" icon="cloud">
          New versions cannot be uploaded until this project’s Google Drive is connected.
        </Alert>
      )}
      {pending > 0 && (
        <Alert tone="warning" icon="clock">
          {pending === 1 ? 'One version is' : `${pending} versions are`} waiting for your review. See “All versions” below.
        </Alert>
      )}
      {error && <Alert>{error}</Alert>}

      {!isDocument && d.status !== 'deleted' && <CurrentGfc gfc={d.currentGfc} open={open} />}

      <section aria-labelledby="versions-heading" className="space-y-3">
        <h2 id="versions-heading" className="text-2xl">
          All versions
        </h2>
        {d.revisions.length ? (
          <ul className="space-y-3">
            {d.revisions.map((r) => (
              <VersionRow key={r.id} r={r} open={open} onDecide={decide} />
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No versions to show.</p>
        )}
      </section>

      {d.activity && <Activity items={d.activity} />}

      <DecisionDialog
        mode={deciding?.mode}
        item={deciding?.item}
        onClose={() => setDeciding(null)}
        onDone={(result) => {
          setDeciding(null)
          if (result) notify(DONE_TEXT[result.status]?.(result) ?? 'Saved')
          onChanged()
        }}
      />
      <LifecycleDialogs
        action={lifecycle}
        onClose={() => setLifecycle(null)}
        onDone={(message) => {
          setLifecycle(null)
          notify(message)
          onChanged()
        }}
      />
      {uploadReady && (
        <UploadDrawingDialog
          open={uploading}
          onClose={() => setUploading(false)}
          project={d.project}
          settings={settings.data}
          access={access.data}
          drawings={[]}
          preset={d}
          storage={storage.data}
        />
      )}
    </div>
  )
}

function BackLink() {
  return (
    <Link to="/drawings" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-chocolate hover:text-bronze-deep">
      <Icon name="chevron-right" size={16} className="rotate-180" /> All drawings
    </Link>
  )
}

/** The version to build from, shown first and set apart so nobody picks an old one by mistake. */
function CurrentGfc({ gfc, open }) {
  if (!gfc) {
    return (
      <Card className="p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-cream text-bronze-deep">
            <Icon name="info" size={22} />
          </span>
          <div>
            <h2 className="text-xl">No GFC drawing yet</h2>
            <p className="mt-1 text-sm text-muted">No version of this drawing has been approved for construction yet. Do not build from it.</p>
          </div>
        </div>
      </Card>
    )
  }
  return (
    <section aria-labelledby="gfc-heading" className="rounded-2xl border-2 border-success bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-success-soft text-success">
            <Icon name="check-circle" size={26} />
          </span>
          <div className="min-w-0">
            <p id="gfc-heading" className="text-xs font-semibold tracking-wide text-success uppercase">
              Current GFC drawing – use this one on site
            </p>
            <p className="mt-0.5 font-serif text-3xl text-chocolate">{gfc.revisionLabel}</p>
            <p className="mt-1 text-sm text-muted">
              Approved {formatDate(gfc.reviewedAt ?? gfc.uploadedAt)}
              {gfc.uploadedBy && ` · uploaded by ${gfc.uploadedBy.name}`}
              {gfc.fileName && ` · ${gfc.fileName} (${fileSize(gfc.sizeBytes)})`}
            </p>
          </div>
        </div>
        {gfc.canOpen && (
          <div className="flex flex-wrap gap-2">
            <Button icon="eye" onClick={open(viewRevision, gfc.id)}>
              View
            </Button>
            <Button variant="outline" icon="download" onClick={open(downloadRevision, gfc.id)}>
              Download
            </Button>
          </div>
        )}
      </div>
    </section>
  )
}

const COMMENT_TEXT = {
  approved: 'Approved',
  rejected: 'Changes requested',
  withdrawn: 'Withdrawn',
  commented: 'Comment',
}

function VersionRow({ r, open, onDecide }) {
  const now = useNow()
  return (
    <li className={`rounded-xl border bg-white p-4 ${r.isCurrentGfc ? 'border-success' : 'border-line'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-semibold text-chocolate">{r.revisionLabel}</p>
          <p className="text-xs text-muted">
            Uploaded {relativeTime(r.uploadedAt, now)} ({formatDate(r.uploadedAt)}){r.uploadedBy && ` by ${r.uploadedBy.name}`}
            {r.fileName && ` · ${r.fileName} (${fileSize(r.sizeBytes)})`}
          </p>
        </div>
        <DrawingStatusBadge status={r.status} issueStatus={r.issueStatus} />
      </div>

      {r.resubmissionOfId && (
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-ivory px-2 py-1 text-xs text-chocolate">
          <Icon name="refresh" size={13} /> Corrected version sent after changes were requested
        </p>
      )}
      {r.status === 'superseded' && (
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-warning-soft px-2 py-1 text-xs font-medium text-warning">
          <Icon name="alert" size={13} /> Outdated – replaced by a newer GFC version{r.supersededAt ? ` on ${formatDate(r.supersededAt)}` : ''}
        </p>
      )}
      {r.notes && (
        <p className="mt-2 rounded-lg bg-ivory px-3 py-2 text-sm text-charcoal">
          <span className="font-medium text-chocolate">Notes: </span>
          {r.notes}
        </p>
      )}
      {r.comments.length > 0 && (
        <ul className="mt-2 space-y-2">
          {r.comments.map((c) => (
            <li key={c.id} className={`rounded-lg px-3 py-2 text-sm ${c.action === 'rejected' ? 'bg-danger-soft' : 'bg-cream/60'}`}>
              <p className={`font-medium ${c.action === 'rejected' ? 'text-danger' : 'text-chocolate'}`}>
                {COMMENT_TEXT[c.action] ?? 'Comment'}
                {c.author && ` by ${c.author.name}`} <span className="font-normal text-muted">· {formatDate(c.createdAt)}</span>
              </p>
              {c.comment && <p className="mt-0.5 whitespace-pre-line text-charcoal">{c.comment}</p>}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {r.canOpen ? (
          <>
            <Button variant="outline" icon="eye" onClick={open(viewRevision, r.id)}>
              View
            </Button>
            <Button variant="outline" icon="download" onClick={open(downloadRevision, r.id)}>
              Download
            </Button>
          </>
        ) : r.fileGoneAt ? (
          <p className="inline-flex items-center gap-1.5 text-xs text-muted">
            <Icon name="file-x" size={14} /> The file is no longer in Google Drive. Its record is kept.
          </p>
        ) : r.fileTrashedAt ? (
          <p className="inline-flex items-center gap-1.5 text-xs text-muted">
            <Icon name="trash" size={14} /> The file is in the project’s Google Drive Trash.
          </p>
        ) : (
          r.hasFile && (
            <p className="inline-flex items-center gap-1.5 text-xs text-muted">
              <Icon name="lock" size={14} /> Older versions can be opened by the Principal Admin and Admin only.
            </p>
          )
        )}
        {r.canDecide && (
          <>
            <Button icon="check-circle" onClick={() => onDecide('approve', r)}>
              Approve
            </Button>
            <Button variant="outline" icon="file-x" onClick={() => onDecide('reject', r)} className="text-danger hover:border-danger">
              Request changes
            </Button>
          </>
        )}
        {r.canWithdraw && (
          <Button variant="ghost" icon="close" onClick={() => onDecide('withdraw', r)}>
            Withdraw
          </Button>
        )}
      </div>
    </li>
  )
}

/** Who did what, newest first. Closed by default to keep the page calm. */
function Activity({ items }) {
  const now = useNow()
  return (
    <details className="group rounded-xl border border-line bg-white">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-base font-medium text-chocolate">
        <span className="inline-flex items-center gap-2">
          <Icon name="history" size={18} /> Activity ({items.length})
        </span>
        <Icon name="chevron-down" size={18} className="transition-transform group-open:rotate-180" />
      </summary>
      {items.length ? (
        <ol className="divide-y divide-line border-t border-line">
          {items.map((a) => (
            <li key={a.id} className="flex flex-col gap-0.5 px-4 py-3 text-sm sm:flex-row sm:items-baseline sm:gap-3">
              <span className="shrink-0 text-xs text-muted sm:w-36" title={new Date(a.createdAt).toLocaleString()}>
                {relativeTime(a.createdAt, now)}
              </span>
              <span className="min-w-0 text-charcoal">
                <span className="font-medium text-chocolate">{a.actor?.name ?? 'System'}</span>
                {' – '}
                {a.summary}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="border-t border-line px-4 py-3 text-sm text-muted">No activity yet.</p>
      )}
    </details>
  )
}
