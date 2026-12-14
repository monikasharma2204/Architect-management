import Button from '../../components/ui/Button'
import Icon from '../../components/icons/Icon'
import { DASHBOARD_WIDGETS } from '../../config/widgets'
import PageHeader from '../../layouts/PageHeader'
import { formatLongDate, greeting } from '../../utils/date'
import Can from '../auth/Can'
import { useSession } from '../auth/sessionContext'
import { useProjectScope } from '../projects/projectScopeContext'

export default function DashboardPage() {
  const { user, can } = useSession()
  const { projectId } = useProjectScope()
  const widgets = DASHBOARD_WIDGETS.filter((widget) => can(widget.permission, projectId))

  return (
    <div className="@container space-y-5 sm:space-y-6">
      <PageHeader
        title={`${greeting()}, ${user.name}`}
        subtitle="Here's the overall status of your projects, approvals, tasks and key updates."
        actions={
          <>
            <span className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-medium text-chocolate">
              <Icon name="calendar" size={18} />
              {formatLongDate()}
            </span>
            <Can permission="projects.create">
              <Button to="/projects?new=1" variant="bronze" icon="plus">
                Create Project
              </Button>
            </Can>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:gap-5 @2xl:grid-flow-row-dense @2xl:grid-cols-2 @5xl:grid-cols-12">
        {widgets.map(({ key, component: Widget, span }) => (
          <div key={key} className={`min-w-0 ${span} [&>*]:h-full`}>
            <Widget />
          </div>
        ))}
      </div>
    </div>
  )
}
