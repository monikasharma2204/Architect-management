import Icon from '../../components/icons/Icon'
import ActionMenu from '../../components/ui/ActionMenu'
import ProgressBar from '../../components/ui/ProgressBar'
import { cn } from '../../utils/cn'
import { useVisibleModules } from '../../layouts/useVisibleModules'
import ProjectCover from './ProjectCover'
import ProjectStatusBadge from './ProjectStatusBadge'
import { PROJECT_LINKS, progressTone, projectDates, projectPlace } from './projectDisplay'

/**
 * One project on the Projects page (grid view). Sized by its own width (container queries).
 * `onOpen(project, link)` handles the quick links; `actions` are the ⋯ menu items.
 */
export default function ProjectCard({ project: p, can, onOpen, actions }) {
  const modules = useVisibleModules()
  const links = PROJECT_LINKS.filter((link) => !link.permission || (can(link.permission, p.id) && modules.some((m) => m.path === link.path)))
  const open = () => onOpen(p, PROJECT_LINKS[0])

  return (
    <article
      className={cn(
        'group/card flex h-full flex-col rounded-2xl border border-line bg-white shadow-card transition-[border-color,box-shadow] duration-300 ease-elegant hover:border-bronze/50 hover:shadow-[0_18px_36px_-22px_rgb(48_33_22/0.4)]',
        p.isArchived && 'opacity-80',
      )}
    >
      <div className="flex flex-1 flex-col gap-3 p-3 @md:flex-row @md:gap-4">
        <button type="button" onClick={open} className="block shrink-0 rounded-xl @md:w-36 @lg:w-44 @2xl:w-52" aria-label={`Open ${p.name}`}>
          <ProjectCover
            project={p}
            className="aspect-[2/1] w-full @md:aspect-auto @md:h-full @md:min-h-40 [&_img]:transition-transform [&_img]:duration-500 [&_img]:ease-elegant group-hover/card:[&_img]:scale-[1.03]"
          />
        </button>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-center gap-2">
            <span className="min-w-0 truncate text-xs font-semibold tracking-wider text-bronze-deep">{p.code}</span>
            <ProjectStatusBadge project={p} />
            <div className="-my-1.5 -mr-1.5 ml-auto">
              <ActionMenu label={`Actions for ${p.name}`} items={actions} icon="lucide-ellipsis" triggerClassName="sm:size-9" />
            </div>
          </div>
          <h2 className="mt-1 text-[1.3125rem] leading-tight">
            <button type="button" onClick={open} title={p.name} className="line-clamp-2 text-left transition-colors hover:text-bronze-deep">
              {p.name}
            </button>
          </h2>

          <ul className="mt-2 space-y-1 text-[0.8125rem] text-muted">
            <MetaLine icon="lucide-map-pin">{projectPlace(p) || 'Location not set'}</MetaLine>
            <MetaLine icon="lucide-calendar-days">{projectDates(p)}</MetaLine>
          </ul>

          <div className="mt-auto pt-3">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <span className="text-muted">Physical progress</span>
              <span className="text-[0.8125rem] font-semibold text-chocolate tabular-nums">{p.progressPct}%</span>
            </div>
            <ProgressBar value={p.progressPct} tone={progressTone(p)} label={`${p.name} physical progress`} className="h-1.5" />
          </div>
        </div>
      </div>

      <dl className="mx-3 grid grid-cols-3 divide-x divide-line rounded-lg bg-ivory/80 py-2">
        <Fact icon="lucide-tag" label="Type" value={p.type} />
        <Fact icon="lucide-layers" label="Floors" value={p.floors} />
        <Fact icon="lucide-users" label="Team strength" value={p.teamStrength} />
      </dl>

      <nav aria-label={`${p.name} sections`} className="flex items-center gap-1 px-3 py-1.5">
        {links.map((link) => (
          <button
            key={link.key}
            type="button"
            onClick={() => onOpen(p, link)}
            className="inline-flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[0.6875rem] font-medium text-chocolate transition-colors hover:bg-cream/70 hover:text-bronze-deep @md:min-h-9 @md:flex-none @md:flex-row @md:gap-1.5 @md:px-2 @md:text-xs"
          >
            <Icon name={link.icon} size={15} strokeWidth={1.75} className="text-bronze-deep" />
            {link.label}
          </button>
        ))}
        <button
          type="button"
          onClick={open}
          aria-label={`Open ${p.name}`}
          className="ml-auto hidden size-9 shrink-0 items-center justify-center rounded-lg text-bronze-deep transition-colors group-hover/card:bg-cream @md:inline-flex"
        >
          <Icon name="lucide-arrow-right" size={16} strokeWidth={1.75} />
        </button>
      </nav>
    </article>
  )
}

function MetaLine({ icon, children }) {
  return (
    <li className="flex items-center gap-2">
      <Icon name={icon} size={15} strokeWidth={1.75} className="text-bronze-deep" />
      <span className="min-w-0 truncate">{children}</span>
    </li>
  )
}

function Fact({ icon, label, value }) {
  return (
    <div className="min-w-0 px-3">
      <dt className="flex items-center gap-1.5 text-[0.6875rem] leading-tight text-muted">
        <Icon name={icon} size={14} strokeWidth={1.75} className="text-bronze-deep" />
        <span className="truncate">{label}</span>
      </dt>
      <dd className="mt-0.5 truncate text-[0.8125rem] font-medium text-chocolate" title={value == null ? undefined : String(value)}>
        {value ?? '—'}
      </dd>
    </div>
  )
}
