import Badge from '../../components/ui/Badge'
import Icon from '../../components/icons/Icon'

/** Revision states in plain words, each with its own icon so colour is never the only signal. */
const REVISION_STATES = {
  gfc: { label: 'GFC – Current', tone: 'success', icon: 'check-circle' },
  under_review: { label: 'Waiting for review', tone: 'warning', icon: 'clock' },
  rejected: { label: 'Changes requested', tone: 'danger', icon: 'file-x' },
  withdrawn: { label: 'Withdrawn', tone: 'neutral', icon: 'close' },
  issued: { label: 'Issued', tone: 'info', icon: 'info' },
  superseded: { label: 'Superseded', tone: 'neutral', icon: 'history' },
}

/** `status` is the revision state; `issueStatus` (e.g. Tender) names an issued, non-GFC revision. */
export default function DrawingStatusBadge({ status, issueStatus }) {
  const state = REVISION_STATES[status] ?? REVISION_STATES.issued
  const label = status === 'issued' && issueStatus?.name ? issueStatus.name : state.label
  return (
    <Badge tone={state.tone}>
      <span className="inline-flex items-center gap-1">
        <Icon name={state.icon} size={13} />
        {label}
      </span>
    </Badge>
  )
}
