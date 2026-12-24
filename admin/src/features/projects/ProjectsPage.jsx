import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Icon from '../../components/icons/Icon'
import ActionMenu from '../../components/ui/ActionMenu'
import AsyncContent from '../../components/ui/AsyncContent'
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
import ProjectStatusBadge from './ProjectStatusBadge'
import { progressTone, projectDates, projectPlace } from './projectDisplay'
import { useProjectScope } from './projectScopeContext'

const PAGE_SIZE = 12
const FILTER_KEYS = ['show', 'city', 'type', 'timeline', 'sort', 'search']

const SUMMARY_CARDS = [
  { key: 'total', label: 'Total Projects', icon: 'lucide-layers' },
  { key: 'Commercial', label: 'Commercial Projects', icon: 'lucide-building-2' },
  { key: 'Residential', label: 'Residential Projects', icon: 'lucide-house' },
  { key: 'Industrial', label: 'Industrial Projects', icon: 'lucide-factory' },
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
          <ProjectCover project={p} className="h-12 w-16 shrink-0 rounded-lg [&_svg]:size-6" />
          <div className="min-w-0 md:max-w-52 2xl:max-w-80">
            <p className="line-clamp-2 font-serif text-lg font-semibold leading-tight text-chocolate" title={p.name}>
              {p.name}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <span className="font-semibold tracking-wider text-bronze-deep">{p.code}</span>
              <ProjectStatusBadge project={p} />
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (p) => (
        <>
          <span className="text-[0.8125rem]">{projectPlace(p) || '—'}</span>
          {/* Between phones (own row) and very wide screens (own column), the dates sit here. */}
          <span className="hidden text-xs text-muted md:block 2xl:hidden">{projectDates(p)}</span>
        </>
      ),
    },
    { key: 'dates', header: 'Schedule', className: 'hidden 2xl:table-cell', render: (p) => <span className="text-xs text-muted">{projectDates(p)}</span> },
    {
      key: 'progress',
      header: 'Progress',
      render: (p) => (
        <span className="flex min-w-24 items-center gap-2">
          <ProgressBar value={p.progressPct} tone={progressTone(p)} label={`${p.name} physical progress`} className="h-1.5 flex-1" />
          <span className="w-9 text-right text-xs font-semibold text-chocolate tabular-nums">{p.progressPct}%</span>
        </span>
      ),
    },
    { key: 'type', header: 'Type', render: (p) => <span className="text-[0.8125rem]">{p.type ?? '—'}</span> },
    { key: 'floors', header: 'Floors', className: 'hidden xl:table-cell', render: (p) => <span className="text-[0.8125rem]">{p.floors ?? '—'}</span> },
    { key: 'team', header: 'Team', render: (p) => <span className="text-[0.8125rem]">{p.teamStrength}</span> },
  ]

  const total = summary.data?.total

  return (
    <div className="space-y-4">
      <PageHeader
        compact
        title="Projects"
        subtitle="Create and manage projects, and follow their progress."
        actions={
          <>
            <SearchInput value={filters.search} onChange={onSearch} placeholder="Search projects…" className="w-full sm:min-w-0 sm:flex-1 lg:w-60 lg:flex-none sm:[&_input]:min-h-10" />
            <ToolGroup className="lg:hidden">
              <IconToggle icon="lucide-sliders-horizontal" label={filtersOpen ? 'Hide filters' : 'Show filters'} pressed={filtersOpen} onClick={() => setFiltersOpen((v) => !v)} badge={activeFilters} />
            </ToolGroup>
            <ToolGroup role="group" aria-label="Layout">
              <IconToggle icon="lucide-layout-grid" label="Grid view" pressed={view === 'grid'} onClick={() => setView('grid')} />
              <IconToggle icon="lucide-list" label="List view" pressed={view === 'list'} onClick={() => setView('list')} />
            </ToolGroup>
            {can('projects.create') && (
              <Button variant="bronze" icon="plus" onClick={() => setEditing({})} className="flex-1 whitespace-nowrap sm:min-h-10 sm:flex-none">
                Create Project
              </Button>
            )}
          </>
        }
      />

      <SummaryCards summary={summary} activeType={filters.type} onType={(type) => setQuery({ type: type === filters.type ? '' : type })} />

      <div className={cn('gap-2 sm:grid-cols-2 md:grid-cols-3 lg:flex lg:flex-wrap lg:items-center xl:flex-nowrap', filtersOpen ? 'grid' : 'hidden')}>
        <FilterSelect icon="lucide-folder-kanban" label="Show" value={filters.show} active={Boolean(filters.show)} onChange={(show) => setQuery({ show })} options={[{ value: '', label: `All Projects${total != null ? ` (${total})` : ''}` }, ...SHOW_OPTIONS]} />
        <FilterSelect
          icon="lucide-map-pin"
          label="Location"
          value={filters.city}
          active={Boolean(filters.city)}
          onChange={(city) => setQuery({ city })}
          options={[{ value: '', label: 'All Locations' }, ...(summary.data?.locations ?? []).map((l) => ({ value: l.city, label: l.state ? `${l.city}, ${l.state}` : l.city }))]}
        />
        <FilterSelect icon="lucide-tag" label="Project type" value={filters.type} active={Boolean(filters.type)} onChange={(type) => setQuery({ type })} options={[{ value: '', label: 'All Project Types' }, ...PROJECT_TYPES.map((t) => ({ value: t, label: t }))]} />
        <FilterSelect icon="lucide-calendar-days" label="Timeline" value={filters.timeline} active={Boolean(filters.timeline)} onChange={(timeline) => setQuery({ timeline })} options={[{ value: '', label: 'Timeline: All' }, ...PROJECT_TIMELINES.map((t) => ({ value: t.value, label: `Timeline: ${t.label}` }))]} />
        <FilterSelect icon="lucide-arrow-up-down" label="Sort" value={filters.sort || 'updated'} onChange={(sort) => setQuery({ sort: sort === 'updated' ? '' : sort })} options={PROJECT_SORTS.map((s) => ({ value: s.value, label: `Sort: ${s.label}` }))} />
        {activeFilters > 0 && (
          <Button variant="ghost" size="sm" icon="lucide-x" onClick={() => setQuery(Object.fromEntries(FILTER_KEYS.filter((k) => k !== 'sort').map((k) => [k, ''])))} className="shrink-0 justify-self-start" aria-label="Clear filters">
            Clear
          </Button>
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
            <Card className="bg-white px-3 py-1 sm:px-4">
              <DataTable caption="Projects" columns={listColumns} rows={rows} onRowClick={(p) => navigate(`/projects/${p.id}`)} actions={(p) => <ActionMenu label={`Actions for ${p.name}`} items={actionsFor(p)} icon="lucide-ellipsis" triggerClassName="sm:size-9" />} />
            </Card>
          ) : (
            <ul className="grid gap-4 xl:grid-cols-2">
              {rows.map((p) => (
                // Raised while its ⋯ menu is open, so the next card does not cover the menu.
                <li key={p.id} className="@container relative has-[[aria-expanded=true]]:z-20">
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

/** Four figures. The type cards also filter the list by that type. */
function SummaryCards({ summary, activeType, onType }) {
  const value = (key) => (key === 'total' ? summary.data?.total : summary.data?.byType?.[key])
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {SUMMARY_CARDS.map((card) => {
        const isType = card.key !== 'total'
        const active = isType && activeType === card.key
        const classes = cn(
          'flex h-full w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left shadow-[0_1px_2px_rgb(48_33_22/0.04)] transition-[border-color,box-shadow,background-color] duration-300 ease-elegant hover:border-bronze/60 hover:shadow-card sm:px-4 sm:py-3',
          active ? 'border-bronze bg-cream/60' : 'border-line bg-white',
        )
        const content = (
          <>
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-bronze/12 text-bronze-deep sm:size-10">
              <Icon name={card.icon} size={20} strokeWidth={1.75} />
            </span>
            <span className="min-w-0">
              <span className="block font-serif text-[1.75rem] font-semibold leading-none text-chocolate">
                {summary.error ? '–' : (value(card.key) ?? <Skeleton className="inline-block h-6 w-8 align-middle" />)}
              </span>
              <span className="mt-0.5 block text-[0.8125rem] leading-tight text-muted">{card.label}</span>
            </span>
          </>
        )
        return (
          <li key={card.key}>
            {isType ? (
              <button type="button" onClick={() => onType(card.key)} aria-pressed={active} title={active ? 'Show all types' : `Show only ${card.key} projects`} className={classes}>
                {content}
              </button>
            ) : (
              <div className={classes}>{content}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Native select styled as a compact filter (keeps keyboard and phone pickers working). Tinted while it is filtering. */
function FilterSelect({ icon, label, value, onChange, options, active }) {
  const current = options.find((o) => o.value === value)?.label ?? options[0]?.label
  return (
    <label
      className={cn(
        'relative flex min-h-11 min-w-0 items-center gap-2 rounded-lg border px-3 text-[0.8125rem] text-chocolate transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-bronze sm:min-h-10 lg:flex-auto',
        active ? 'border-bronze bg-cream/70 font-medium' : 'border-line-strong bg-white hover:border-bronze',
      )}
    >
      <span className="sr-only">{label}</span>
      <Icon name={icon} size={16} strokeWidth={1.75} className="text-bronze-deep" />
      <span className="min-w-0 flex-1 truncate">{current}</span>
      <Icon name="chevron-down" size={14} className="pointer-events-none text-muted" />
      <select value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 w-full cursor-pointer opacity-0">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function ToolGroup({ className, children, ...rest }) {
  return (
    <div className={cn('inline-flex shrink-0 rounded-lg border border-line-strong bg-white p-0.5', className)} {...rest}>
      {children}
    </div>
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
        'relative inline-flex h-9.5 w-10 shrink-0 items-center justify-center rounded-md transition-colors sm:h-8.5 sm:w-9',
        pressed ? 'bg-cream text-bronze-deep' : 'text-muted hover:bg-cream/60 hover:text-chocolate',
        className,
      )}
    >
      <Icon name={icon} size={17} strokeWidth={1.75} />
      {badge > 0 && <span className="absolute -right-1.5 -top-1.5 flex size-4 items-center justify-center rounded-full bg-bronze-deep text-[0.625rem] font-semibold text-white">{badge}</span>}
    </button>
  )
}

function CardsSkeleton({ view }) {
  if (view === 'list') return <Card className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</Card>
  return (
    <ul className="grid gap-4 xl:grid-cols-2" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="rounded-2xl border border-line bg-white p-3">
          <div className="flex flex-col gap-4 sm:flex-row">
            <Skeleton className="aspect-[2/1] w-full rounded-xl sm:aspect-auto sm:h-40 sm:w-40" />
            <div className="flex-1 space-y-3 py-1">
              <Skeleton className="h-3 w-1/3" />
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-3 w-1/2" />
              <Skeleton className="h-1.5 w-full" />
            </div>
          </div>
          <Skeleton className="mt-3 h-12 w-full rounded-lg" />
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
