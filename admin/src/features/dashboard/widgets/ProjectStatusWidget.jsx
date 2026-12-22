import { Link } from 'react-router-dom'
import AsyncContent from '../../../components/ui/AsyncContent'
import ProgressBar from '../../../components/ui/ProgressBar'
import WidgetCard from '../../../components/ui/WidgetCard'
import { HEALTH } from '../../../config/dashboard'
import { getProjectStatus } from '../../../services/dashboard.service'
import { cn } from '../../../utils/cn'
import ProjectCover from '../../projects/ProjectCover'
import { useWidgetData } from '../hooks/useWidgetData'

// Health is entered on the project (Projects → Edit), never worked out from progress.
const NOT_ASSESSED = { label: 'Not assessed', tone: 'neutral' }
const healthOf = (project) => HEALTH[project.health] ?? NOT_ASSESSED

// Status pills as in the reference: soft fill, matching border, dark text.
const PILL = {
  success: 'border-success/30 bg-success-soft text-success',
  warning: 'border-warning/30 bg-warning-soft text-warning',
  danger: 'border-danger/30 bg-danger-soft text-danger',
  info: 'border-info/30 bg-info-soft text-info',
  neutral: 'border-line-strong bg-ivory text-muted',
}

// One grid for the header and every row so the columns line up.
// Type gets its own column from @sm (24rem); below that it sits under the project name.
// Only very narrow phones (below @xs, 20rem) stack progress under the name.
const ROW = cn(
  'grid items-center gap-x-3 gap-y-2',
  'grid-cols-[3.5rem_minmax(0,1fr)_auto]',
  '@xs/ps:grid-cols-[3.5rem_minmax(0,1.5fr)_minmax(5.5rem,1.2fr)_5.75rem]',
  '@sm/ps:grid-cols-[3.5rem_minmax(0,1.4fr)_minmax(0,0.8fr)_minmax(5.5rem,1.2fr)_5.75rem]',
  '@lg/ps:grid-cols-[4rem_minmax(0,1.5fr)_minmax(0,0.9fr)_minmax(7rem,1.4fr)_6.5rem]',
)

/** Active projects: cover picture, name, type, physical progress and the health set on the project. */
export default function ProjectStatusWidget({ className }) {
  const state = useWidgetData(getProjectStatus)

  return (
    <WidgetCard
      title="Project Status Summary"
      subtitle="Quick view of all projects and their progress."
      action={{ label: 'View All Projects', to: '/projects' }}
      className={className}
    >
      <AsyncContent state={state} empty={{ icon: 'projects', title: 'No active projects', message: 'Active projects will be listed here.' }}>
        {(projects) => (
          <div className="@container/ps" role="table" aria-label="Project status summary">
            <div role="row" className={cn(ROW, 'hidden rounded-lg bg-cream/70 px-3 py-2.5 text-sm font-semibold text-chocolate @xs/ps:grid')}>
              <span role="columnheader" className="col-span-2">
                Project
              </span>
              <span role="columnheader" className="hidden @sm/ps:block">
                Type
              </span>
              <span role="columnheader">Progress</span>
              <span role="columnheader">Status</span>
            </div>
            <div role="rowgroup" className="divide-y divide-line">
              {projects.map((project) => {
                const health = healthOf(project)
                return (
                  <Link
                    key={project.id}
                    role="row"
                    to={`/projects/${project.id}`}
                    aria-label={`${project.name}${project.type ? `, ${project.type}` : ''}, ${project.progress}% complete, ${health.label}. Open project`}
                    className={cn(
                      ROW,
                      'rounded-lg px-3 py-3 transition-colors hover:bg-ivory focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-bronze',
                    )}
                  >
                    <ProjectCover project={project} className="aspect-[4/3] w-14 rounded-md shadow-xs @lg/ps:w-16 [&_svg]:size-5" />
                    <span role="cell" className="min-w-0">
                      <span className="block truncate font-semibold text-chocolate">{project.name}</span>
                      <span className="block truncate text-xs text-muted @sm/ps:hidden">{project.type ?? '—'}</span>
                    </span>
                    <span role="cell" className="hidden truncate text-sm text-charcoal @sm/ps:block">
                      {project.type ?? '—'}
                    </span>
                    <span role="cell" className="col-span-3 flex items-center gap-2.5 @xs/ps:col-span-1">
                      <ProgressBar
                        value={project.progress}
                        tone={health.tone === 'neutral' ? 'bronze' : health.tone}
                        label={`${project.name} progress`}
                        className="h-2.5 min-w-0 flex-1"
                      />
                      <span className="w-10 shrink-0 text-right text-sm font-semibold tabular-nums text-chocolate">{project.progress}%</span>
                    </span>
                    <span role="cell" className="col-start-3 row-start-1 justify-self-end @xs/ps:col-start-auto @xs/ps:row-start-auto @xs/ps:justify-self-stretch">
                      <span
                        className={cn(
                          'inline-flex min-h-8 w-full items-center justify-center whitespace-nowrap rounded-full border px-2.5 text-xs font-semibold @lg/ps:text-sm',
                          PILL[health.tone] ?? PILL.neutral,
                        )}
                      >
                        {health.label}
                      </span>
                    </span>
                  </Link>
                )
              })}
            </div>
          </div>
        )}
      </AsyncContent>
    </WidgetCard>
  )
}
