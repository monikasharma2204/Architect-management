import { useState } from 'react'
import { Link } from 'react-router-dom'
import Alert from '../../components/ui/Alert'
import Button from '../../components/ui/Button'
import Icon from '../../components/icons/Icon'
import { useNow } from '../../hooks/useNow'
import { relativeTime } from '../../utils/date'
import { fileSize } from '../../utils/fileSize'
import DrawingStatusBadge from './DrawingStatusBadge'
import { downloadRevision, viewRevision } from './fileAccess'

/**
 * One drawing version with its main actions always visible: View, Download, and (when allowed)
 * Approve / Request changes / Withdraw. Used by the review queue and My uploads.
 */
export default function RevisionCard({ item, onDecide, showReviewer }) {
  const now = useNow()
  const [error, setError] = useState(null)
  const doc = item.document
  const open = (fn) => async () => {
    setError(null)
    try {
      await fn(item.id)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <li className="rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-chocolate">
            <Link to={`/drawings/${doc.id}`} className="underline-offset-2 hover:text-bronze-deep hover:underline">
              {doc.docNumber}
            </Link>{' '}
            <span className="font-normal text-muted">·</span> {item.revisionLabel}
          </p>
          <p className="text-base text-charcoal">{doc.title}</p>
          <p className="mt-1 text-xs text-muted">
            {doc.discipline?.name}
            {doc.level && ` · ${doc.level}`} · uploaded by {item.uploadedBy?.name ?? 'someone'} {relativeTime(item.uploadedAt, now)}
            {item.fileName && ` · ${item.fileName} (${fileSize(item.sizeBytes)})`}
          </p>
        </div>
        <DrawingStatusBadge status={item.status} issueStatus={item.issueStatus} />
      </div>

      {item.resubmissionOfId && (
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-ivory px-2 py-1 text-xs text-chocolate">
          <Icon name="refresh" size={13} /> Corrected version sent after changes were requested
        </p>
      )}
      {item.notes && (
        <p className="mt-2 rounded-lg bg-ivory px-3 py-2 text-sm text-charcoal">
          <span className="font-medium text-chocolate">Notes: </span>
          {item.notes}
        </p>
      )}
      {showReviewer && item.reviewComment && (
        <div className={`mt-2 rounded-lg px-3 py-2 text-sm ${item.status === 'rejected' ? 'bg-danger-soft text-danger' : 'bg-success-soft text-success'}`}>
          <p className="font-medium">
            {item.status === 'rejected' ? 'Changes requested' : 'Reviewer’s comment'}
            {item.reviewedBy && ` by ${item.reviewedBy.name}`}
          </p>
          <p className="mt-0.5 whitespace-pre-line text-charcoal">{item.reviewComment}</p>
        </div>
      )}
      {doc.currentGfcRevision && item.status === 'under_review' && (
        <p className="mt-2 text-xs text-muted">The site team keeps using {doc.currentGfcRevision.revisionLabel} until this is approved.</p>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="outline" icon="eye" onClick={open(viewRevision)}>
          View
        </Button>
        <Button variant="outline" icon="download" onClick={open(downloadRevision)}>
          Download
        </Button>
        {item.canDecide && (
          <>
            <Button icon="check-circle" onClick={() => onDecide('approve', item)}>
              Approve
            </Button>
            <Button variant="outline" icon="file-x" onClick={() => onDecide('reject', item)} className="text-danger hover:border-danger">
              Request changes
            </Button>
          </>
        )}
        {item.canWithdraw && (
          <Button variant="ghost" icon="close" onClick={() => onDecide('withdraw', item)}>
            Withdraw
          </Button>
        )}
      </div>
      {error && <Alert className="mt-2">{error}</Alert>}
    </li>
  )
}
