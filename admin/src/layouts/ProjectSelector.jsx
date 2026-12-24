import Dropdown from '../components/ui/Dropdown'
import Icon from '../components/icons/Icon'
import { useProjectScope } from '../features/projects/projectScopeContext'
import { cn } from '../utils/cn'

/** `compact`: narrower on phones, for the role portals. */
export default function ProjectSelector({ compact }) {
  const { projects, projectId, setProjectId, isLoading } = useProjectScope()
  const selected = projects.find((p) => p.id === projectId)
  const label = selected ? selected.name : `All Projects${isLoading ? '' : ` (${projects.length})`}`

  return (
    <Dropdown
      align="right"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={`Project: ${label}`}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-xl border border-line-strong bg-white px-3 text-sm font-medium text-chocolate hover:border-chocolate sm:max-w-[16rem] sm:px-4',
            compact ? 'max-w-[7.5rem]' : 'max-w-[11rem]',
          )}
        >
          <Icon name="layers" size={18} />
          <span className="truncate">{label}</span>
          <Icon name="chevron-down" size={16} className="ml-auto" />
        </button>
      )}
    >
      {(close) => (
        <ul role="listbox" aria-label="Choose a project" className="max-h-80 overflow-y-auto">
          {[{ id: 'all', name: `All Projects (${projects.length})` }, ...projects].map((project) => {
            const isSelected = project.id === projectId
            return (
              <li key={project.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    setProjectId(project.id)
                    close()
                  }}
                  className={cn(
                    'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm hover:bg-ivory',
                    isSelected && 'font-medium text-chocolate',
                  )}
                >
                  <span className="min-w-0 flex-1 truncate">{project.name}</span>
                  {project.code && <span className="text-xs text-muted">{project.code}</span>}
                  {isSelected && <Icon name="check-circle" size={16} className="text-bronze-deep" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Dropdown>
  )
}
