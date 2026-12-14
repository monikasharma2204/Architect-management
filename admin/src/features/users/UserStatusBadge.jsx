import Badge from '../../components/ui/Badge'
import { USER_STATUS } from '../../config/access'

export default function UserStatusBadge({ user }) {
  const status = USER_STATUS[user.status] ?? { label: user.status, tone: 'neutral' }
  return (
    <span className="inline-flex flex-wrap gap-1">
      <Badge tone={status.tone}>{status.label}</Badge>
      {user.isLocked && <Badge tone="danger">Locked</Badge>}
    </span>
  )
}
