import Icon from '../../components/icons/Icon'
import ActionMenu from '../../components/ui/ActionMenu'
import Badge from '../../components/ui/Badge'
import ProgressBar from '../../components/ui/ProgressBar'
import { PROJECT_STATUS } from '../../config/access'
import { cn } from '../../utils/cn'
import ProjectCover from './ProjectCover'
import { PROJECT_LINKS, progressTone, projectDates, projectPlace } from './projectDisplay'

/**
 * One project on the Projects page (grid view).
 * `onOpen(project, link)` handles the quick links; `actions` are the ⋯ menu items.
 */
export default function ProjectCard({ project: p, can, onOpen, actions }) {
  const status = PROJECT_STATUS[p.status]
  const links = PROJECT_LINKS.filter((link) => !link.permission || can(link.permission, p.id))

  return (
    <article className={cn('flex flex-col rounded-2xl border border-line bg-white/85 p-3 shadow-card transition-shadow hover:shadow-[0_14px_32px_-18px_rgb(48_33_22/0.35)] sm:p-4', p.isArchived && 'opacity-80')}>
      <div className="flex flex-col gap-4 @md:flex-row">
        <button type="button" onClick={() => onOpen(p, PROJECT_LINKS[0])} className="block shrink-0 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bronze" aria-label={`Open ${p.name}`}>
          <ProjectCover project={p} className="aspect-[16/10] w-full @md:aspect-auto @md:h-full @md:min-h-44 @md:w-44 @xl:w-56" />
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="font-serif text-xl font-semibold leading-snug text-chocolate sm:text-[1.4rem]">
                <button type="button" onClick={() => onOpen(p, PROJECT_LINKS[0])} className="text-left hover:text-bronze-deep">
                  {p.name}
                </button>
              </h2>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                <span>{p.code}</span>
                {p.isArchived ? <Badge>Archived</Badge> : p.status !== 'active' && <Badge tone={status.tone}>{status.label}</Badge>}
              </p>
            </div>
            <div className="-mr-2 -mt-1">
              <ActionMenu label={`Actions for ${p.name}`} items={actions} />
            </div>
          </div>

          <ul className="mt-2 space-y-1.5 text-sm text-charcoal">
            <li className="flex items-center gap-2">
              <Icon name="map-pin" size={16} className="text-bronze-deep" />
              <span className="truncate">{projectPlace(p) || 'Location not set'}</span>
            </li>
            <li className="flex items-center gap-2">
              <Icon name="calendar" size={16} className="text-bronze-deep" />
              <span>{projectDates(p)}</span>
            </li>
          </ul>

          <div className="mt-3">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium text-chocolate">Physical Progress</span>
              <span className="font-serif text-xl font-semibold text-chocolate">{p.progressPct}%</span>
            </div>
            <ProgressBar value={p.progressPct} tone={progressTone(p)} label={`${p.name} physical progress`} className="mt-1.5 h-2.5" />
          </div>

          <dl className="mt-4 grid grid-cols-3 divide-x divide-line">
            <Fact icon="building" label="Type" value={p.type} />
            <Fact icon="layers" label="Floors" value={p.floors} />
            <Fact icon="users" label="Team Strength" value={p.teamStrength} />
          </dl>
        </div>
      </div>

      <nav aria-label={`${p.name} sections`} className="mt-3 flex items-center gap-1 border-t border-line pt-2">
        <div className="flex min-w-0 flex-1 items-center">
          {links.map((link) => (
            <button
              key={link.key}
              type="button"
              onClick={() => onOpen(p, link)}
              className="inline-flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[0.7rem] font-medium text-chocolate hover:bg-cream/70 @md:flex-none @md:flex-row @md:gap-1.5 @md:px-2.5 @md:text-[0.8rem]"
            >
              <Icon name={link.icon} size={16} className="text-bronze-deep" />
              {link.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => onOpen(p, PROJECT_LINKS[0])}
          aria-label={`Open ${p.name}`}
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-cream/80 text-bronze-deep hover:bg-cream"
        >
          <Icon name="arrow-right" size={18} />
        </button>
      </nav>
    </article>
  )
}

function Fact({ icon, label, value }) {
  return (
    <div className="flex min-w-0 items-start gap-2 px-2 first:pl-0 sm:px-3">
      <Icon name={icon} size={20} className="mt-0.5 hidden text-bronze-deep @xl:block" />
      <div className="min-w-0">
        <dt className="text-[0.7rem] leading-tight text-muted">{label}</dt>
        <dd className="break-words text-sm font-medium leading-snug text-chocolate">{value ?? '—'}</dd>
      </div>
    </div>
  )
}
