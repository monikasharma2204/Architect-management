import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ActionMenu from '../../components/ui/ActionMenu'
import Alert from '../../components/ui/Alert'
import AsyncContent from '../../components/ui/AsyncContent'
import Avatar from '../../components/ui/Avatar'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import DataTable from '../../components/ui/DataTable'
import ErrorState from '../../components/ui/ErrorState'
import ProgressBar from '../../components/ui/ProgressBar'
import SectionHeader from '../../components/ui/SectionHeader'
import { SkeletonRows } from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toastContext'
import Icon from '../../components/icons/Icon'
import { PROJECT_STATUS, USER_STATUS } from '../../config/access'
import { HEALTH } from '../../config/dashboard'
import { useAsync } from '../../hooks/useAsync'
import { getProject, listMembers, removeMember } from '../../services/projects.service'
import { listRoles } from '../../services/roles.service'
import { formatDate } from '../../utils/date'
import { useSession } from '../auth/sessionContext'
import DeleteProjectDialog from './DeleteProjectDialog'
import { MemberFormModal, MemberPermissionsModal } from './MemberModals'
import ProjectCover from './ProjectCover'
import { progressTone, projectPlace } from './projectDisplay'
import ProjectFormModal from './ProjectFormModal'
import StorageCard from './StorageCard'
import { ArchiveDialog } from './ProjectsPage'
import { useProjectScope } from './projectScopeContext'

export default function ProjectDetailPage() {
  const { projectId } = useParams()
  const { can } = useSession()
  const { notify } = useToast()
  const { reload: reloadSelector } = useProjectScope()
  const project = useAsync(() => getProject(projectId), projectId)
  const members = useAsync(() => listMembers(projectId), projectId)
  const canManage = can('projects.manage_members', projectId)
  const roles = useAsync(() => (canManage ? listRoles('project') : []), `${projectId}|${canManage}`)

  const [editing, setEditing] = useState(null)
  const [archiving, setArchiving] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const navigate = useNavigate()
  const [memberForm, setMemberForm] = useState(null)
  const [overriding, setOverriding] = useState(null)
  const [removing, setRemoving] = useState(null)

  if (project.error) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Card>
          <ErrorState message={project.error.message} onRetry={project.reload} />
        </Card>
      </div>
    )
  }
  if (!project.data) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Card className="p-6">
          <SkeletonRows rows={4} />
        </Card>
      </div>
    )
  }

  const p = project.data
  const writable = !p.isArchived
  const status = PROJECT_STATUS[p.status]
  const changed = () => {
    project.reload()
    reloadSelector?.()
  }

  const memberColumns = [
    {
      key: 'person',
      header: 'Person',
      primary: true,
      render: (m) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={m.user.name} src={m.user.avatarUrl} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium text-chocolate">{m.user.name}</p>
            <p className="truncate text-xs text-muted">{m.designation || (canManage && m.user.email)}</p>
          </div>
        </div>
      ),
    },
    { key: 'role', header: 'Project role', render: (m) => (m.role ? <Badge tone="bronze">{m.role.name}</Badge> : <span className="text-xs text-muted">None</span>) },
    canManage && {
      key: 'overrides',
      header: 'Adjustments',
      render: (m) => {
        const allow = m.overrides.filter((o) => o.effect === 'allow').length
        const deny = m.overrides.length - allow
        return m.overrides.length ? (
          <span className="flex flex-wrap gap-1">
            {allow > 0 && <Badge tone="success">+{allow} allowed</Badge>}
            {deny > 0 && <Badge tone="danger">−{deny} denied</Badge>}
          </span>
        ) : (
          <span className="text-xs text-muted">Role only</span>
        )
      },
    },
    { key: 'status', header: 'Account', render: (m) => <Badge tone={USER_STATUS[m.user.status]?.tone}>{USER_STATUS[m.user.status]?.label}</Badge> },
  ].filter(Boolean)

  return (
    <div className="space-y-6">
      <BackLink />
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-bronze-deep">{p.code}</p>
          <h1 className="text-3xl leading-tight sm:text-4xl">{p.name}</h1>
          <p className="mt-2 flex flex-wrap gap-2">
            {p.isArchived ? <Badge>Archived</Badge> : <Badge tone={status.tone}>{status.label}</Badge>}
            {p.health && <Badge tone={HEALTH[p.health].tone}>{HEALTH[p.health].label}</Badge>}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {writable && can('projects.edit', p.id) && (
            <Button variant="outline" icon="edit" onClick={() => setEditing(p)}>
              Edit
            </Button>
          )}
          {can('projects.archive', p.id) && (
            <Button variant="outline" icon={p.isArchived ? 'refresh' : 'archive'} onClick={() => setArchiving(p)}>
              {p.isArchived ? 'Restore' : 'Archive'}
            </Button>
          )}
          {can('projects.delete', p.id) && (
            <Button variant="outline" icon="trash" onClick={() => setDeleting(p)} className="text-danger hover:border-danger">
              Delete
            </Button>
          )}
        </div>
      </div>

      {p.isArchived && (
        <Alert tone="info" icon="archive">
          Archived {formatDate(p.archivedAt)}
          {p.archivedBy && ` by ${p.archivedBy.name}`}. The project is read-only and hidden from the dashboard.
        </Alert>
      )}

      <div className="grid gap-6 xl:items-start xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="min-w-0 space-y-6">
        <Card className="p-4 sm:p-5">
          <ProjectCover project={p} className="mb-4 aspect-[16/9] w-full" />
          <SectionHeader icon="info" title="Overview" />
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 text-sm">
            <Detail label="Client" value={p.clientName} />
            <Detail label="Type" value={p.type} />
            <Detail label="Location" value={projectPlace(p)} />
            {p.location && (p.city || p.state) && <Detail label="Site address" value={p.location} />}
            <Detail label="Floors" value={p.floors} />
            <Detail label="Team strength" value={String(p.teamStrength ?? p.memberCount)} />
            <Detail label="Start" value={p.startDate && formatDate(p.startDate)} />
            <Detail label="Expected completion" value={p.plannedEndDate && formatDate(p.plannedEndDate)} />
            {p.actualEndDate && <Detail label="Actual end" value={formatDate(p.actualEndDate)} />}
            <dt className="text-muted">Physical progress</dt>
            <dd className="flex items-center gap-2">
              <ProgressBar value={p.progressPct} tone={progressTone(p)} label="Physical progress" className="flex-1" />
              <span className="text-xs">{p.progressPct}%</span>
            </dd>
            <Detail label="Created" value={`${formatDate(p.createdAt)}${p.createdBy ? ` by ${p.createdBy.name}` : ''}`} />
          </dl>
          {p.description && <p className="mt-4 whitespace-pre-line border-t border-line pt-4 text-sm text-charcoal">{p.description}</p>}
        </Card>
        <StorageCard project={p} />
        </div>

        <Card className="p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <SectionHeader icon="users" title="Team" count={members.data?.length} subtitle="Who works on this project and what they can do." />
            {writable && canManage && (
              <Button size="sm" icon="user-plus" onClick={() => setMemberForm({})}>
                Add member
              </Button>
            )}
          </div>
          <div className="mt-4">
            <AsyncContent state={members} empty={{ icon: 'users', title: 'No members yet' }}>
              {(rows) => (
                <DataTable
                  caption="Project members"
                  columns={memberColumns}
                  rows={rows}
                  actions={
                    writable && canManage
                      ? (m) => (
                          <ActionMenu
                            label={`Actions for ${m.user.name}`}
                            items={[
                              { label: 'Change role', icon: 'edit', onClick: () => setMemberForm(m) },
                              { label: 'Permissions', icon: 'lock', onClick: () => setOverriding(m) },
                              { label: 'Remove from project', icon: 'user-x', tone: 'danger', onClick: () => setRemoving(m) },
                            ]}
                          />
                        )
                      : undefined
                  }
                />
              )}
            </AsyncContent>
          </div>
        </Card>
      </div>

      <DeleteProjectDialog
        project={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(deleted) => {
          notify(`${deleted.name} deleted`)
          reloadSelector?.()
          navigate('/projects', { replace: true })
        }}
      />
      <ProjectFormModal
        project={editing}
        onClose={() => setEditing(null)}
        onSaved={(saved) => {
          setEditing(null)
          notify(`${saved.name} saved`)
          changed()
        }}
      />
      <ArchiveDialog project={archiving} onClose={() => setArchiving(null)} onDone={(saved) => { notify(`${saved.name} ${saved.isArchived ? 'archived' : 'restored'}`); changed() }} />
      <MemberFormModal
        projectId={p.id}
        member={memberForm}
        roles={roles.data ?? []}
        existingUserIds={(members.data ?? []).map((m) => m.user.id)}
        onClose={() => setMemberForm(null)}
        onSaved={(m, isNew) => {
          setMemberForm(null)
          notify(isNew ? `${m.user.name} added to the project` : `${m.user.name} updated`)
          members.reload()
          project.reload()
        }}
      />
      <MemberPermissionsModal
        projectId={p.id}
        member={overriding}
        roles={roles.data ?? []}
        onClose={() => setOverriding(null)}
        onSaved={(m) => {
          setOverriding(null)
          notify(`Permissions saved for ${m.user.name}`)
          members.reload()
        }}
      />
      <ConfirmDialog
        open={Boolean(removing)}
        title={removing ? `Remove ${removing.user.name}?` : ''}
        message="They lose access to this project straight away. Their past work on it is kept."
        confirmLabel="Remove"
        tone="danger"
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          await removeMember(p.id, removing.id)
          notify(`${removing.user.name} removed from the project`)
          members.reload()
          project.reload()
        }}
      />
    </div>
  )
}

function BackLink() {
  return (
    <Link to="/projects" className="inline-flex min-h-9 items-center gap-1 text-sm font-medium text-chocolate hover:text-bronze-deep">
      <Icon name="chevron-right" size={16} className="rotate-180" /> All projects
    </Link>
  )
}

function Detail({ label, value }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 text-charcoal">{value || '—'}</dd>
    </>
  )
}
