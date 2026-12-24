import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { SelectField } from '../../components/form/Field'
import ActionMenu from '../../components/ui/ActionMenu'
import Alert from '../../components/ui/Alert'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import DataTable from '../../components/ui/DataTable'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Pagination from '../../components/ui/Pagination'
import { SkeletonRows } from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toastContext'
import Icon from '../../components/icons/Icon'
import { useAsync } from '../../hooks/useAsync'
import PageHeader from '../../layouts/PageHeader'
import { getDrawingAccess, getDrawingSettings, getDrawingStats, getMySubmissions, getReviewQueue, listDrawings, listFolders } from '../../services/drawings.service'
import { getStorageStatus, startStorageConnect } from '../../services/storage.service'
import { cn } from '../../utils/cn'
import { formatDate } from '../../utils/date'
import { useProjectScope } from '../projects/projectScopeContext'
import { storageReason, storageSuccess } from '../projects/storageReasons'
import ArchivePanel from './ArchivePanel'
import DisciplinesDialog from './DisciplinesDialog'
import DocumentsPanel from './DocumentsPanel'
import DrawingFilters from './DrawingFilters'
import { EMPTY_FILTERS, hasFilters } from './filters'
import DrawingStatusBadge from './DrawingStatusBadge'
import FileTypeIcon from './FileTypeIcon'
import { downloadRevision, viewRevision } from './fileAccess'
import FoldersBox, { MoveToFolderDialog } from './FoldersBox'
import LifecycleDialogs from './LifecycleDialogs'
import RevisionList from './RevisionList'
import { canStore } from './storageTargets'
import TransmittalsPanel from './TransmittalsPanel'
import UploadDrawingDialog from './UploadDrawingDialog'
import { useUploads } from './uploadsContext'

/**
 * Drawings & Documents for the project chosen in the header (or here). One place for the formal
 * drawing register, work in progress, reviews, transmittals, other documents and the archive.
 * Every list comes from the Server, which decides what each person may see.
 */
export default function DrawingsPage() {
  const { projects, projectId, setProjectId } = useProjectScope()
  // Someone on a single project goes straight to it.
  const project = projects.find((p) => p.id === projectId) ?? (projects.length === 1 ? projects[0] : null)

  return (
    <div className="space-y-6">
      <PageHeader title="Drawings & Documents" subtitle="Find, view, upload and issue project drawings and documents." />
      {project ? (
        <ProjectDrawings key={project.id} project={project} projects={projects} onProject={setProjectId} />
      ) : (
        <Card className="mx-auto max-w-xl p-6 text-center sm:p-8">
          <span className="mx-auto mb-4 inline-flex size-14 items-center justify-center rounded-2xl bg-cream text-bronze-deep">
            <Icon name="drawing" size={28} />
          </span>
          <h2 className="text-2xl">Choose a project</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">Drawings are kept project by project. Pick the project you want to work on.</p>
          <ProjectPicker projects={projects} value="" onChange={setProjectId} className="mx-auto mt-5 max-w-sm text-left" />
        </Card>
      )}
    </div>
  )
}

function ProjectPicker({ projects, value, onChange, className, compact }) {
  return (
    <SelectField
      label="Project"
      className={cn(compact && '[&>label]:sr-only [&>div]:mt-0', className)}
      value={value}
      onChange={(e) => e.target.value && onChange(e.target.value)}
      placeholder={value ? undefined : 'Choose a project'}
      options={projects.map((p) => ({ value: p.id, label: `${p.code} – ${p.name}` }))}
    />
  )
}

const DRIVE = {
  connected: { label: 'Google Drive connected', tone: 'success', icon: 'cloud' },
  needs_reconnect: { label: 'Drive needs reconnecting', tone: 'warning', icon: 'alert' },
  disconnected: { label: 'Drive disconnected', tone: 'neutral', icon: 'cloud' },
  not_connected: { label: 'Drive not connected', tone: 'neutral', icon: 'cloud' },
}

function ProjectDrawings({ project, projects, onProject }) {
  const { version } = useUploads()
  const { notify } = useToast()
  const navigate = useNavigate()
  const settings = useAsync(getDrawingSettings)
  const access = useAsync(() => getDrawingAccess(project.id), project.id)
  const storage = useAsync(() => getStorageStatus(project.id), project.id)
  const [changed, setChanged] = useState(0)
  const stats = useAsync(() => getDrawingStats(project.id), `${project.id}|${version}|${changed}`)
  const [params, setParams] = useSearchParams()
  const [uploading, setUploading] = useState(null) // { preset } | null
  const [action, setAction] = useState(null)
  const [fileError, setFileError] = useState(null)
  const [folderId, setFolderId] = useState('') // '' everything, 'none' not in a folder
  const folders = useAsync(() => listFolders(project.id), `${project.id}|${version}|${changed}`)
  const [moving, setMoving] = useState(null)
  const [managing, setManaging] = useState(false) // disciplines dialog
  const closeUpload = useCallback(() => setUploading(null), [])
  const closeMove = useCallback(() => setMoving(null), [])
  const closeDisciplines = useCallback(() => setManaging(false), [])

  // Google Drive can be connected from here; Google returns with ?storage=…, shown once.
  const [connecting, setConnecting] = useState(false)
  const outcome = params.get('storage')
  const [driveError, setDriveError] = useState(() => (outcome === 'error' ? storageReason(params.get('reason')) : null))
  const outcomeShown = useRef(false)
  useEffect(() => {
    if (!outcome || outcomeShown.current) return
    outcomeShown.current = true
    if (outcome === 'connected') notify(storageSuccess(params.get('reason')))
    const next = new URLSearchParams(params)
    next.delete('storage')
    next.delete('reason')
    setParams(next, { replace: true })
  }, [outcome, notify, params, setParams])
  const connectDrive = async () => {
    setConnecting(true)
    setDriveError(null)
    try {
      const { authUrl } = await startStorageConnect(project.id, {
        returnTo: 'drawings',
        connectionId: storage.data?.status === 'needs_reconnect' ? storage.data.connections?.find((c) => c.isPrimary)?.id : undefined,
      })
      window.location.assign(authUrl)
    } catch (err) {
      setDriveError(err.message)
      setConnecting(false)
    }
  }

  const perms = access.data?.permissions ?? []
  const can = (key) => perms.includes(key)
  const canReview = can('drawings.approve') || can('drawings.view_unreleased')
  const canUpload = can('drawings.upload')

  const tabs = [
    can('drawings.view') && { key: 'register', label: 'Drawing Register', icon: 'check-circle' },
    can('drawings.view') && { key: 'all', label: 'All Drawings', icon: 'drawing' },
    canReview && { key: 'review', label: 'Waiting for Review', icon: 'clock', count: stats.data?.waiting },
    canUpload && { key: 'mine', label: 'My Uploads', icon: 'upload', count: stats.data?.rejected, countTone: 'danger' },
    can('drawings.view') && { key: 'transmittals', label: 'Transmittals', icon: 'file-check' },
    can('drawings.documents_view') && { key: 'documents', label: 'Other Documents', icon: 'document' },
    can('drawings.archive') && { key: 'archive', label: 'Archived', icon: 'archive' },
  ].filter(Boolean)
  const tab = tabs.find((t) => t.key === params.get('tab'))?.key ?? tabs[0]?.key
  const setTab = (key) => setParams(key === tabs[0]?.key ? {} : { tab: key }, { replace: true })
  const refresh = () => setChanged((n) => n + 1)
  const listsChanged = () => {
    folders.reload()
    settings.reload()
  }
  const folderCount = { register: 'register', all: 'all', documents: 'documents' }[tab]
  // Drawings to choose from (new version, or linking a document), loaded only when a form needs them.
  const needOptions = Boolean(uploading) || tab === 'documents'
  const options = useAsync(
    () => (needOptions ? listDrawings(project.id, { scope: 'all', limit: 100 }).then((r) => r.data) : null),
    `${project.id}|${needOptions}|${version}|${changed}`,
  )
  const drawingOptions = options.data ?? []

  const error = settings.error ?? access.error
  if (error) {
    return (
      <Card>
        <ErrorState message={error.message} onRetry={() => (settings.error ? settings.reload() : access.reload())} />
      </Card>
    )
  }
  if (!settings.data || !access.data) {
    return (
      <Card className="p-6">
        <SkeletonRows rows={5} />
      </Card>
    )
  }

  const s = storage.data
  const storageReady = canStore(s)
  const drive = DRIVE[s?.status] ?? DRIVE.not_connected
  const nearlyFull = s?.connected && ['critical', 'full'].includes(s.storageLevel)

  return (
    <div className="space-y-5">
      {/* Project, storage and the main action */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-bronze-deep">{project.code}</p>
            <h2 className="truncate text-2xl text-chocolate">{project.name}</h2>
            {s && (
              <p className="mt-1.5">
                <Badge tone={nearlyFull ? 'warning' : drive.tone}>
                  <span className="inline-flex items-center gap-1.5">
                    <Icon name={nearlyFull ? 'alert' : drive.icon} size={13} />
                    {nearlyFull ? (s.storageLevel === 'full' ? 'Google Drive is full' : 'Google Drive almost full') : drive.label}
                  </span>
                </Badge>
              </p>
            )}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {projects.length > 1 && <ProjectPicker projects={projects} value={project.id} onChange={onProject} compact className="sm:w-72" />}
            {can('drawings.settings') && (
              <Button variant="outline" icon="layers" onClick={() => setManaging(true)}>
                Disciplines
              </Button>
            )}
            {canUpload && (
              <Button icon="upload" onClick={() => setUploading({ preset: null })} disabled={!storageReady}>
                Upload Drawing
              </Button>
            )}
          </div>
        </div>
        {nearlyFull && s.canManage && (
          <Alert tone="warning" className="mt-4">
            {s.storageLevel === 'full' ? 'The Primary Google Drive is full, so uploads to it will fail. ' : 'The Primary Google Drive is almost full. '}
            <Link to={`/projects/${project.id}`} className="font-medium underline">
              Add another Google Drive or change the Primary
            </Link>
          </Alert>
        )}
        {s && !s.connected && (canUpload || s.canManage) && (
          <Alert tone="info" icon="cloud" className="mt-4">
            {s.status === 'needs_reconnect'
              ? 'Google no longer accepts the saved sign-in of this project’s Primary Google Drive, so its files cannot be opened and uploads to it are paused. '
              : 'This project’s files are kept in its own Google Drive, which is not connected yet, so nothing can be uploaded. '}
            {s.canManage ? (
              s.configured ? (
                <span className="mt-2 block">
                  <Button size="sm" icon="cloud" onClick={connectDrive} disabled={connecting} className="min-h-11 sm:min-h-9">
                    {connecting ? 'Opening Google…' : s.status === 'needs_reconnect' ? 'Reconnect Google Drive' : 'Connect Google Drive'}
                  </Button>
                </span>
              ) : (
                'Google Drive has not been set up on the Server yet: its Google settings are missing.'
              )
            ) : (
              'Please ask the Principal Admin to connect it.'
            )}
          </Alert>
        )}
        {storage.error && <Alert className="mt-4">{storage.error.message}</Alert>}
        {driveError && <Alert className="mt-4">{driveError}</Alert>}
      </Card>

      <StatCards stats={stats.data} onOpen={setTab} />

      {tabs.length > 1 && <TabBar tabs={tabs} active={tab} onChange={setTab} />}

      {folderCount && <FoldersBox project={project} state={folders} countKey={folderCount} value={folderId} onChange={setFolderId} onChanged={refresh} />}

      {fileError && <Alert>{fileError}</Alert>}

      {(tab === 'register' || tab === 'all') && (
        <RegisterPanel
          key={tab}
          scope={tab}
          folderId={folderId}
          onMove={setMoving}
          project={project}
          settings={settings.data}
          access={access.data}
          storageReady={storageReady}
          version={`${version}|${changed}`}
          onUploadVersion={(doc) => setUploading({ preset: doc })}
          onArchive={(doc) => setAction({ type: 'archive', doc })}
          onFileError={setFileError}
          onOpen={(doc) => navigate(`/drawings/${doc.id}`)}
        />
      )}
      {tab === 'review' && <ReviewList project={project} version={`${version}|${changed}`} onChanged={refresh} />}
      {tab === 'mine' && <MyUploads project={project} version={`${version}|${changed}`} onChanged={refresh} />}
      {tab === 'transmittals' && <TransmittalsPanel project={project} canCreate={can('drawings.transmit')} />}
      {tab === 'documents' && (
        <DocumentsPanel
          project={project}
          settings={settings.data}
          access={access.data}
          drawings={drawingOptions}
          canUpload={can('drawings.documents_upload')}
          storage={s}
          storageReady={storageReady}
          folders={folders.data?.folders ?? []}
          folderId={folderId}
          onListsChanged={listsChanged}
          onMove={setMoving}
          version={changed}
        />
      )}
      {tab === 'archive' && <ArchivePanel project={project} canTrash={can('drawings.delete')} onChanged={refresh} />}

      <UploadDrawingDialog
        open={Boolean(uploading)}
        onClose={closeUpload}
        project={project}
        settings={settings.data}
        access={access.data}
        drawings={drawingOptions.filter((d) => d.actions.uploadRevision)}
        storage={s}
        preset={uploading?.preset ?? null}
        folders={folders.data?.folders ?? []}
        folderId={folderId === 'none' ? '' : folderId}
        onListsChanged={listsChanged}
      />
      <DisciplinesDialog open={managing} onClose={closeDisciplines} disciplines={settings.data.disciplines} onChanged={settings.reload} />
      <MoveToFolderDialog
        doc={moving}
        folders={folders.data?.folders ?? []}
        onClose={closeMove}
        onDone={(message) => {
          setMoving(null)
          notify(message)
          refresh()
        }}
      />
      <LifecycleDialogs
        action={action}
        onClose={() => setAction(null)}
        onDone={(message) => {
          setAction(null)
          notify(message)
          refresh()
        }}
      />
    </div>
  )
}

/** Overview figures, what needs action first. Each card only appears when the person may see that figure; a click opens the list. */
function StatCards({ stats, onOpen }) {
  if (!stats) return null
  const cards = [
    { key: 'waiting', label: 'Waiting for review', value: stats.waiting, icon: 'clock', tab: 'review', warn: stats.waiting > 0 },
    { key: 'rejected', label: 'Changes requested', value: stats.rejected, icon: 'file-x', tab: 'mine', danger: stats.rejected > 0 },
    { key: 'gfc', label: 'Current GFC', value: stats.gfc, icon: 'check-circle', tab: 'register' },
    { key: 'total', label: 'All drawings', value: stats.total, icon: 'drawing', tab: 'all' },
    { key: 'documents', label: 'Other documents', value: stats.documents, icon: 'document', tab: 'documents' },
    { key: 'archived', label: 'Archived', value: stats.archived, icon: 'archive', tab: 'archive' },
  ].filter((c) => c.value != null)
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
      {cards.map((c) => (
        <li key={c.key}>
          <button
            type="button"
            onClick={() => onOpen(c.tab)}
            className="flex h-full w-full items-center gap-3 rounded-xl border border-line bg-white p-3 text-left shadow-xs transition-colors hover:border-bronze focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze sm:p-4"
          >
            <span
              className={cn(
                'inline-flex size-10 shrink-0 items-center justify-center rounded-lg',
                c.danger ? 'bg-danger-soft text-danger' : c.warn ? 'bg-warning-soft text-warning' : 'bg-cream text-bronze-deep',
              )}
            >
              <Icon name={c.icon} size={20} />
            </span>
            <span className="min-w-0">
              <span className="block font-serif text-2xl leading-none text-chocolate tabular-nums">{c.value}</span>
              <span className="mt-1 block text-xs text-muted">{c.label}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Tabs that wrap onto a second line instead of scrolling sideways; a plain list on phones. */
function TabBar({ tabs, active, onChange }) {
  return (
    <>
      <SelectField
        label="Show"
        className="sm:hidden"
        value={active}
        onChange={(e) => onChange(e.target.value)}
        options={tabs.map((t) => ({ value: t.key, label: t.count ? `${t.label} (${t.count})` : t.label }))}
      />
      <div role="tablist" aria-label="Drawing lists" className="hidden flex-wrap gap-2 sm:flex">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={active === t.key}
            onClick={() => onChange(t.key)}
            className={cn(
              'inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze',
              active === t.key ? 'border-chocolate bg-chocolate text-ivory' : 'border-line bg-white text-charcoal hover:border-bronze',
            )}
          >
            <Icon name={t.icon} size={16} />
            {t.label}
            {t.count > 0 && (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-xs font-semibold',
                  active === t.key ? 'bg-ivory/20 text-ivory' : t.countTone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning',
                )}
              >
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>
    </>
  )
}

function ReviewList({ project, version, onChanged }) {
  const queue = useAsync(() => getReviewQueue(project.id), `${project.id}|${version}`)
  return (
    <RevisionList
      state={queue}
      onChanged={onChanged}
      empty={{ icon: 'check-circle', title: 'Nothing waiting for review', message: 'New uploads from consultants, clients and admins will appear here.' }}
    />
  )
}

function MyUploads({ project, version, onChanged }) {
  const mine = useAsync(() => getMySubmissions(project.id), `${project.id}|${version}`)
  return (
    <RevisionList
      state={mine}
      showReviewer
      onChanged={onChanged}
      empty={{ icon: 'upload', title: 'You have not uploaded any drawings yet', message: 'Your uploads, their status and the reviewer’s comments will appear here.' }}
    />
  )
}

/**
 * Drawing Register (current GFC drawings only) or All Drawings (everything this person may see).
 * The current GFC version is always the first thing on each row.
 */
function RegisterPanel({ scope, folderId, onMove, project, settings, access, storageReady, version, onUploadVersion, onArchive, onFileError, onOpen }) {
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  // Opening another folder keeps the filters and starts at its first page.
  const [shownFolder, setShownFolder] = useState(folderId)
  if (shownFolder !== folderId) {
    setShownFolder(folderId)
    setPage(1)
  }
  const query = { ...filters, folderId, scope, page }
  const list = useAsync(() => listDrawings(project.id, query), `${project.id}|${JSON.stringify(query)}|${version}`)
  const changeFilters = useCallback((next) => {
    setFilters(next)
    setPage(1)
  }, [])
  const seesWork = access.permissions.includes('drawings.view_unreleased')
  const disciplines = settings.disciplines.filter((d) => d.isActive && (access.allDisciplines || access.disciplineIds.includes(d.id)))
  const rows = list.data?.data ?? []

  const open = (fn, id) => async () => {
    onFileError(null)
    try {
      await fn(id)
    } catch (err) {
      onFileError(err.message)
    }
  }

  const shown = (d) => d.currentGfc ?? d.latest

  const columns = [
    {
      key: 'drawing',
      header: 'Drawing',
      primary: true,
      render: (d) => (
        <div className="flex min-w-0 items-start gap-3">
          <FileTypeIcon extension={shown(d)?.extension} />
          <div className="min-w-0">
            <Link to={`/drawings/${d.id}`} className="group/link block rounded-sm">
              <span className="block font-semibold text-chocolate underline-offset-2 group-hover/link:text-bronze-deep group-hover/link:underline">{d.docNumber}</span>
              <span className="line-clamp-2 text-sm text-charcoal" title={d.title}>
                {d.title}
              </span>
            </Link>
            <p className="text-xs text-muted">
              {d.discipline?.name}
              {d.level ? ` · ${d.level}` : ''}
              {d.folder ? ` · ${d.folder.name}` : ''}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'revision',
      header: 'Version',
      render: (d) => (
        <div className="space-y-1.5">
          {d.currentGfc ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-success-soft px-2 py-0.5 text-sm font-semibold text-success">
              <Icon name="check-circle" size={14} /> GFC {d.currentGfc.revisionLabel}
            </span>
          ) : (
            <span className="text-xs text-muted">No GFC yet</span>
          )}
          {d.latest && (
            <span className={cn('flex items-center gap-1 text-xs', d.hasNewerWork ? 'text-warning' : 'text-muted')}>
              {d.hasNewerWork && <Icon name="alert" size={13} />}
              {d.hasNewerWork ? `Newer ${d.latest.revisionLabel} in progress` : `Latest ${d.latest.revisionLabel}`}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Classification · Status',
      render: (d) => (
        <div className="flex flex-col items-start gap-1.5">
          {d.currentGfc && <DrawingStatusBadge status="gfc" />}
          {d.latest && <DrawingStatusBadge status={d.latest.status} issueStatus={d.latest.issueStatus} />}
        </div>
      ),
    },
    {
      key: 'uploaded',
      header: 'Uploaded',
      render: (d) => {
        const r = shown(d)
        return r ? (
          <div className="text-sm">
            <p className="text-charcoal">{r.uploadedBy?.name ?? '—'}</p>
            <p className="text-xs text-muted">{formatDate(r.uploadedAt)}</p>
          </div>
        ) : (
          '—'
        )
      },
    },
    {
      key: 'open',
      header: 'Open',
      render: (d) =>
        d.currentGfc?.hasFile ? (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" icon="eye" onClick={open(viewRevision, d.currentGfc.id)} className="min-h-11 sm:min-h-9" aria-label={`View ${d.docNumber} GFC`}>
              View
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon="download"
              onClick={open(downloadRevision, d.currentGfc.id)}
              className="min-h-11 sm:min-h-9"
              aria-label={`Download ${d.docNumber} GFC`}
            >
              Download
            </Button>
          </div>
        ) : (
          <Button size="sm" variant="ghost" icon="arrow-right" onClick={() => onOpen(d)} className="min-h-11 sm:min-h-9">
            Details
          </Button>
        ),
    },
  ]

  return (
    <Card className="p-4 sm:p-5">
      <p className="mb-4 text-sm text-muted">
        {scope === 'register'
          ? 'The current construction drawings. Each row shows the one valid GFC version to build from.'
          : seesWork
            ? 'Every drawing on this project, including work in progress and drawings waiting for review.'
            : 'Every drawing you can see on this project.'}
      </p>
      <DrawingFilters
        filters={filters}
        onChange={changeFilters}
        disciplines={disciplines}
        levels={list.data?.meta?.levels ?? []}
        classifications={settings.issueStatuses.filter((x) => x.isActive && x.key !== 'under_review')}
        seesWork={seesWork}
        scope={scope}
      />

      <div className="mt-4">
        {list.error ? (
          <ErrorState message={list.error.message} onRetry={list.reload} />
        ) : !list.data ? (
          <SkeletonRows rows={5} />
        ) : rows.length ? (
          <>
            <DataTable
              caption={`${scope === 'register' ? 'Drawing register' : 'Drawings'} of ${project.name}`}
              columns={columns}
              rows={rows}
              actions={(d) => (
                <ActionMenu
                  label={`More actions for ${d.docNumber}`}
                  items={[
                    { label: 'Details and history', icon: 'history', onClick: () => onOpen(d) },
                    d.actions.uploadRevision && storageReady && { label: 'Upload new version', icon: 'upload', onClick: () => onUploadVersion(d) },
                    d.actions.moveToFolder && { label: 'Move to folder', icon: 'folder', onClick: () => onMove(d) },
                    d.actions.archive && { label: 'Archive', icon: 'archive', onClick: () => onArchive(d) },
                  ]}
                />
              )}
            />
            <Pagination meta={list.data.meta} onPage={setPage} />
          </>
        ) : (
          <EmptyState
            icon="drawing"
            title={hasFilters(filters) || folderId ? 'No drawings match' : scope === 'register' ? 'No GFC drawings yet' : 'No drawings yet'}
            message={
              hasFilters(filters) || folderId
                ? 'Try another folder or clear some filters.'
                : scope === 'register'
                  ? 'Drawings appear here once they are Good for Construction.'
                  : 'Upload the first drawing for this project.'
            }
          />
        )}
      </div>
    </Card>
  )
}
