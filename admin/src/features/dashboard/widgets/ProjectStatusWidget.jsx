import AsyncContent from '../../../components/ui/AsyncContent'
import Badge from '../../../components/ui/Badge'
import ProgressBar from '../../../components/ui/ProgressBar'
import WidgetCard from '../../../components/ui/WidgetCard'
import Icon from '../../../components/icons/Icon'
import { HEALTH } from '../../../config/dashboard'
import { getProjectStatus } from '../../../services/dashboard.service'
import { useWidgetData } from '../hooks/useWidgetData'

function Thumbnail({ project }) {
  if (project.thumbnailUrl) {
    return <img src={project.thumbnailUrl} alt="" className="size-10 shrink-0 rounded-md object-cover" />
  }
  return (
    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-md bg-cream text-bronze-deep">
      <Icon name="building" size={18} />
    </span>
  )
}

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
          <div className="scrollbar-thin -mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
            <table className="w-full min-w-[24rem] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-muted">
                  <th scope="col" className="py-2 pr-3 font-medium">Project</th>
                  <th scope="col" className="py-2 pr-3 font-medium">Progress</th>
                  <th scope="col" className="py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((project) => {
                  const health = HEALTH[project.health] ?? HEALTH.on_track
                  return (
                    <tr key={project.id} className="border-b border-line last:border-0">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-3">
                          <Thumbnail project={project} />
                          <span className="min-w-0">
                            <span className="block font-medium text-chocolate">{project.name}</span>
                            <span className="block text-xs text-muted">{project.type}</span>
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <ProgressBar value={project.progress} tone={health.tone} label={`${project.name} progress`} className="w-16 sm:w-20" />
                          <span className="w-9 text-right text-xs font-semibold text-chocolate">{project.progress}%</span>
                        </div>
                      </td>
                      <td className="py-2.5">
                        <Badge tone={health.tone}>{health.label}</Badge>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </AsyncContent>
    </WidgetCard>
  )
}
