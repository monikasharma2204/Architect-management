import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Icon from '../../components/icons/Icon'
import ActionMenu from '../../components/ui/ActionMenu'
import AsyncContent from '../../components/ui/AsyncContent'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import ConfirmDialog from '../../components/ui/ConfirmDialog'
import DataTable from '../../components/ui/DataTable'
import Pagination from '../../components/ui/Pagination'
import ProgressBar from '../../components/ui/ProgressBar'
import SearchInput from '../../components/ui/SearchInput'
import { Skeleton } from '../../components/ui/Skeleton'
import { useToast } from '../../components/ui/toastContext'
import { PROJECT_SORTS, PROJECT_STATUS, PROJECT_TIMELINES, PROJECT_TYPES } from '../../config/access'
import { useAsync } from '../../hooks/useAsync'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import PageHeader from '../../layouts/PageHeader'
import { archiveProject, getProjectSummary, restoreProject, searchProjects } from '../../services/projects.service'
import { cn } from '../../utils/cn'
import { useSession } from '../auth/sessionContext'
import DeleteProjectDialog from './DeleteProjectDialog'
import ProjectCard from './ProjectCard'
import ProjectCover from './ProjectCover'
import ProjectFormModal from './ProjectFormModal'
import { progressTone, projectDates, projectPlace } from './projectDisplay'
import { useProjectScope } from './projectScopeContext'

const PAGE_SIZE = 12
const FILTER_KEYS = ['show', 'city', 'type', 'timeline', 'sort', 'search']

const SUMMARY_CARDS = [
  { key: 'total', label: 'Total Projects', icon: 'layers' },
  { key: 'Commercial', label: 'Commercial Projects', icon: 'building-2' },
  { key: 'Residential', label: 'Residential Projects', icon: 'home' },
  { key: 'Industrial', label: 'Industrial Projects', icon: 'factory' },
]

/** "show" filter: a project status, or archived projects. */
const SHOW_OPTIONS = [...Object.entries(PROJECT_STATUS).map(([value, s]) => ({ value, label: `${s.label} Projects` })), { value: 'archived', label: 'Archived Projects' }]

export default function ProjectsPage() {
  const { can } = useSession()
  const { notify } = useToast()
  const { setProjectId, reload: reloadSelector } = useProjectScope()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [view, setView] = useLocalStorage('admin.projectsView', 'grid')
  const [filtersOpen, setFiltersOpen] = useState(false)

  const filters = Object.fromEntries(FILTER_KEYS.map((key) => [key, params.get(key) ?? '']))
  const page = Number(params.get('page')) || 1
  const query = {
    search: filters.search,
    city: filters.city,
    type: filters.type,
    timeline: filters.timeline,
    sort: filters.sort || 'updated',
    ...(filters.show === 'archived' ? { archived: 'true' } : { status: filters.show }),
    page,
    limit: PAGE_SIZE,
  }
  const state = useAsync(() => searchProjects(query), JSON.stringify(query))
  const summary = useAsync(getProjectSummary)
  // The dashboard's Create Project button opens the form here (/projects?new=1).
  const wantsNew = params.get('new') === '1'
  const [editing, setEditing] = useState(() => (wantsNew && can('projects.create') ? {} : null))
  const [archiving, setArchiving] = useState(null)
  const [deleting, setDeleting] = useState(null)
  useEffect(() => {
    if (!wantsNew) return
    setParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('new')
      return next
    }, { replace: true })
  }, [wantsNew, setParams])

  const setQuery = useCallback(
    (changes) =>
      setParams((current) => {
        const next = new URLSearchParams(current)
        for (const [name, value] of Object.entries(changes)) {
          if (value) next.set(name, value)
          else next.delete(name)
        }
        if (!('page' in changes)) next.delete('page')
        return next
      }),
    [setParams],
  )
  const onSearch = useCallback((search) => setQuery({ search }), [setQuery])
  const activeFilters = ['show', 'city', 'type', 'timeline', 'search'].filter((key) => filters[key]).length

  const changed = () => {
    state.reload()
    summary.reload()
    reloadSelector?.()
  }

  /** Overview opens the project page; other links open the module with this project selected. */
  const openProject = (project, link) => {
    if (!link?.path) return navigate(`/projects/${project.id}`)
    setProjectId(project.id)
    navigate(link.path)
  }

  const actionsFor = (p) => [
    { label: 'View', icon: 'arrow-right', onClick: () => navigate(`/projects/${p.id}`) },
    !p.isArchived && can('projects.edit', p.id) && { label: 'Edit', icon: 'edit', onClick: () => setEditing(p) },
    can('projects.archive', p.id) && { label: p.isArchived ? 'Restore' : 'Archive', icon: p.isArchived ? 'refresh' : 'archive', onClick: () => setArchiving(p) },
    can('projects.delete', p.id) && { label: 'Delete', icon: 'trash', tone: 'danger', onClick: () => setDeleting(p) },
  ]

  const listColumns = [
    {
      key: 'project',
      header: 'Project',
      primary: true,
      render: (p) => (
        <div className="flex min-w-0 items-center gap-3">
          <ProjectCover project={p} className="hidden h-12 w-16 shrink-0 rounded-lg sm:block" />
          <div className="min-w-0">
            <p className="truncate font-medium text-chocolate">{p.name}</p>
            <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
              {p.code}
              {p.isArchived ? <Badge>Archived</Badge> : p.status !== 'active' && <Badge tone={PROJECT_STATUS[p.status].tone}>{PROJECT_STATUS[p.status].label}</Badge>}
            </p>
          </div>
        </div>
      ),
    },
    { key: 'location', header: 'Location', render: (p) => <span className="text-sm">{projectPlace(p) || '—'}</span> },
    { key: 'dates', header: 'Schedule', className: 'hidden xl:table-cell', render: (p) => <span className="text-xs text-muted">{projectDates(p)}</span> },
    {
      key: 'progress',
      header: 'Progress',
      render: (p) => (
        <span className="flex min-w-28 items-center gap-2">
          <ProgressBar value={p.progressPct} tone={progressTone(p)} label={`${p.name} physical progress`} className="flex-1" />
          <span className="w-9 text-right text-xs font-medium">{p.progressPct}%</span>
        </span>
      ),
    },
    { key: 'type', header: 'Type', render: (p) => <span className="text-sm">{p.type ?? '—'}</span> },
    { key: 'floors', header: 'Floors', className: 'hidden lg:table-cell', render: (p) => <span className="text-sm">{p.floors ?? '—'}</span> },
    { key: 'team', header: 'Team', render: (p) => <span className="text-sm">{p.teamStrength}</span> },
  ]

  const total = summary.data?.total
  const showLabel = filters.show ? SHOW_OPTIONS.find((o) => o.value === filters.show)?.label : `All Projects${total != null ? ` (${total})` : ''}`

  return (
    <div className="space-y-5">
      <PageHeader
        title="Projects"
        subtitle="Manage all projects, create new projects, view progress, project details and key information."
        actions={
          <>
            <SearchInput value={filters.search} onChange={onSearch} placeholder="Search projects…" className="w-full sm:w-64" />
            <IconToggle icon="filter" label={filtersOpen ? 'Hide filters' : 'Show filters'} pressed={filtersOpen} onClick={() => setFiltersOpen((v) => !v)} className="lg:hidden" badge={activeFilters} />
            <div className="inline-flex rounded-lg border border-line-strong bg-white p-0.5" role="group" aria-label="Layout">
              <IconToggle icon="projects" label="Grid view" pressed={view === 'grid'} onClick={() => setView('grid')} />
              <IconToggle icon="list" label="List view" pressed={view === 'list'} onClick={() => setView('list')} />
            </div>
          </>
        }
      />

      <SummaryStrip summary={summary} canCreate={can('projects.create')} onCreate={() => setEditing({})} activeType={filters.type} onType={(type) => setQuery({ type: type === filters.type ? '' : type })} />

      <div className={cn('flex-col gap-3 lg:flex lg:flex-row lg:flex-wrap lg:items-center', filtersOpen ? 'flex' : 'hidden')}>
        <FilterSelect icon="projects" label="Show" value={filters.show} onChange={(show) => setQuery({ show })} filled options={[{ value: '', label: `All Projects${total != null ? ` (${total})` : ''}` }, ...SHOW_OPTIONS]} display={showLabel} />
        <FilterSelect
          icon="map-pin"
          label="Location"
          value={filters.city}
          onChange={(city) => setQuery({ city })}
          options={[{ value: '', label: 'All Locations' }, ...(summary.data?.locations ?? []).map((l) => ({ value: l.city, label: l.state ? `${l.city}, ${l.state}` : l.city }))]}
        />
        <FilterSelect icon="building" label="Project type" value={filters.type} onChange={(type) => setQuery({ type })} options={[{ value: '', label: 'All Project Types' }, ...PROJECT_TYPES.map((t) => ({ value: t, label: t }))]} />
        <FilterSelect icon="calendar" label="Timeline" value={filters.timeline} onChange={(timeline) => setQuery({ timeline })} options={[{ value: '', label: 'Timeline: All' }, ...PROJECT_TIMELINES.map((t) => ({ value: t.value, label: `Timeline: ${t.label}` }))]} />
        <FilterSelect icon="sort" label="Sort" value={filters.sort || 'updated'} onChange={(sort) => setQuery({ sort: sort === 'updated' ? '' : sort })} options={PROJECT_SORTS.map((s) => ({ value: s.value, label: `Sort: ${s.label}` }))} className="lg:ml-auto" />
        {activeFilters > 0 && (
          <button type="button" onClick={() => setQuery(Object.fromEntries(FILTER_KEYS.filter((k) => k !== 'sort').map((k) => [k, ''])))} className="min-h-10 self-start rounded-lg px-2 text-xs font-medium text-bronze-deep underline-offset-4 hover:underline lg:self-auto">
            Clear filters
          </button>
        )}
      </div>

      <AsyncContent
        state={{ ...state, data: state.data?.data }}
        loading={<CardsSkeleton view={view} />}
        empty={{
          icon: 'projects',
          title: activeFilters ? 'No projects match these filters' : 'No projects yet',
          message: activeFilters ? 'Try another search or clear the filters.' : can('projects.create') ? 'Create your first project to see it here.' : 'Projects you are added to appear here.',
        }}
      >
        {(rows) =>
          view === 'list' ? (
            <Card className="p-3 sm:p-4">
              <DataTable caption="Projects" columns={listColumns} rows={rows} onRowClick={(p) => navigate(`/projects/${p.id}`)} actions={(p) => <ActionMenu label={`Actions for ${p.name}`} items={actionsFor(p)} />} />
            </Card>
          ) : (
            <ul className="grid gap-5 xl:grid-cols-2">
              {rows.map((p) => (
                <li key={p.id} className="@container">
                  <ProjectCard project={p} can={can} onOpen={openProject} actions={actionsFor(p)} />
                </li>
              ))}
            </ul>
          )
        }
      </AsyncContent>
      <Pagination meta={state.data?.meta} onPage={(next) => setQuery({ page: String(next) })} />

      <ProjectFormModal
        project={editing}
        onClose={() => setEditing(null)}
        onSaved={(project, isNew) => {
          setEditing(null)
          notify(isNew ? `Project ${project.code} created` : `${project.name} saved`)
          changed()
        }}
      />
      <DeleteProjectDialog
        project={deleting}
        onClose={() => setDeleting(null)}
        onDeleted={(p) => {
          setDeleting(null)
          notify(`${p.name} deleted`)
          changed()
        }}
      />
      <ArchiveDialog project={archiving} onClose={() => setArchiving(null)} onDone={(p) => { notify(`${p.name} ${p.isArchived ? 'archived' : 'restored'}`); changed() }} />
    </div>
  )
}

function SummaryStrip({ summary, canCreate, onCreate, activeType, onType }) {
  const value = (key) => (key === 'total' ? summary.data?.total : summary.data?.byType?.[key])
  return (
    <Card className="flex flex-col gap-4 p-4 sm:p-5 xl:flex-row xl:items-center">
      <ul className="grid flex-1 grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-4 md:divide-x md:divide-line">
        {SUMMARY_CARDS.map((card) => {
          const isType = card.key !== 'total'
          const content = (
            <>
              <Icon name={card.icon} size={40} strokeWidth={1.3} className="text-bronze-deep max-sm:size-8" />
              <span className="min-w-0 text-left">
                <span className="block font-serif text-3xl font-semibold leading-none text-chocolate sm:text-4xl">
                  {summary.error ? '–' : value(card.key) ?? <Skeleton className="inline-block h-7 w-8 align-middle" />}
                </span>
                <span className="mt-1 block text-xs text-charcoal sm:text-sm">{card.label}</span>
              </span>
            </>
          )
          return (
            <li key={card.key} className="md:px-4 md:first:pl-0">
              {isType ? (
                <button
                  type="button"
                  onClick={() => onType(card.key)}
                  aria-pressed={activeType === card.key}
                  title={activeType === card.key ? 'Show all types' : `Show only ${card.key} projects`}
                  className={cn('-m-2 flex w-[calc(100%+1rem)] items-center gap-3 rounded-xl p-2 hover:bg-cream/50', activeType === card.key && 'bg-cream/70')}
                >
                  {content}
                </button>
              ) : (
                <div className="flex items-center gap-3">{content}</div>
              )}
            </li>
          )
        })}
      </ul>
      {canCreate && (
        <Button variant="bronze" icon="plus" onClick={onCreate} className="w-full shrink-0 sm:w-auto sm:self-end xl:self-center">
          Create Project
        </Button>
      )}
    </Card>
  )
}

/** Native select styled as a filter chip (keeps keyboard and phone pickers working). */
function FilterSelect({ icon, label, value, onChange, options, filled, display, className }) {
  const current = display ?? options.find((o) => o.value === value)?.label ?? options[0]?.label
  return (
    <label
      className={cn(
        'relative flex min-h-11 items-center gap-2 rounded-lg border px-3 text-sm shadow-[0_1px_2px_rgb(48_33_22/0.04)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-bronze lg:min-w-44',
        filled ? 'border-bronze-deep bg-bronze-deep font-medium text-white' : 'border-line-strong bg-white text-chocolate hover:border-chocolate',
        className,
      )}
    >
      <span className="sr-only">{label}</span>
      {!filled && <Icon name={icon} size={18} className="text-chocolate" />}
      <span className="flex-1 truncate pr-5">{current}</span>
      <Icon name="chevron-down" size={16} className="pointer-events-none absolute right-3" />
      <select value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function IconToggle({ icon, label, pressed, onClick, className, badge }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'relative inline-flex size-10 items-center justify-center rounded-md text-chocolate transition-colors',
        pressed ? 'bg-cream text-bronze-deep' : 'hover:bg-cream/60',
        className,
      )}
    >
      <Icon name={icon} size={19} />
      {badge > 0 && <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-bronze-deep text-[0.6rem] font-semibold text-white">{badge}</span>}
    </button>
  )
}

function CardsSkeleton({ view }) {
  if (view === 'list') return <Card className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</Card>
  return (
    <ul className="grid gap-5 xl:grid-cols-2" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="rounded-2xl border border-line bg-white/70 p-4">
          <div className="flex flex-col gap-4 sm:flex-row">
            <Skeleton className="aspect-[16/10] w-full rounded-xl sm:h-44 sm:w-52" />
            <div className="flex-1 space-y-3">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}

/** Archive (read-only, hidden from the dashboard) or restore a project. */
export function ArchiveDialog({ project, onClose, onDone }) {
  const restoring = project?.isArchived
  return (
    <ConfirmDialog
      open={Boolean(project)}
      title={project ? `${restoring ? 'Restore' : 'Archive'} ${project.name}?` : ''}
      message={
        restoring
          ? 'The project becomes editable again and returns to the dashboard.'
          : 'The project becomes read-only and leaves the dashboard. Its records and team are kept, and you can restore it at any time.'
      }
      confirmLabel={restoring ? 'Restore' : 'Archive'}
      withReason={!restoring}
      onClose={onClose}
      onConfirm={async (reason) => onDone(restoring ? await restoreProject(project.id) : await archiveProject(project.id, reason))}
    />
  )
}
