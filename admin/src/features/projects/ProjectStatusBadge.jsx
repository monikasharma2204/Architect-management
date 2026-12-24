import Badge from '../../components/ui/Badge'
import { PROJECT_STATUS } from '../../config/access'

/** A project's status, or "Archived". */
export default function ProjectStatusBadge({ project }) {
  const status = project.isArchived ? { label: 'Archived', tone: 'neutral' } : PROJECT_STATUS[project.status]
  return (
    <Badge tone={status.tone} className="gap-1.5 text-[0.6875rem]">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {status.label}
    </Badge>
  )
}
