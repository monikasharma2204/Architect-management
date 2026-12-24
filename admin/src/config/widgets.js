import AttendanceWidget from '../features/dashboard/widgets/AttendanceWidget'
import KeyAlertsWidget from '../features/dashboard/widgets/KeyAlertsWidget'
import OpenIssuesWidget from '../features/dashboard/widgets/OpenIssuesWidget'
import OverallProgressWidget from '../features/dashboard/widgets/OverallProgressWidget'
import OverdueTasksWidget from '../features/dashboard/widgets/OverdueTasksWidget'
import PendingActionsWidget from '../features/dashboard/widgets/PendingActionsWidget'
import PendingApprovalsWidget from '../features/dashboard/widgets/PendingApprovalsWidget'
import ProjectStatusWidget from '../features/dashboard/widgets/ProjectStatusWidget'
import RecentActivityWidget from '../features/dashboard/widgets/RecentActivityWidget'
import StatCards from '../features/dashboard/widgets/StatCards'
import TodaysActivitiesWidget from '../features/dashboard/widgets/TodaysActivitiesWidget'

/**
 * Dashboard widget registry, in display order.
 *
 * - `permission`: the widget is shown only when the user holds it (the Server also filters the data).
 * - `span`: grid width. The grid responds to the width of the content area (container queries),
 *   so it adapts when the sidebar collapses: 1 column when narrow, 2 from @2xl (42rem), 12 from @5xl (64rem).
 *   Class names are written out in full so Tailwind can find them.
 *
 * To hide, reorder or resize a widget, change this list; no page code needs to change.
 * A later step can load this layout from the Server per role.
 */
export const DASHBOARD_WIDGETS = [
  { key: 'stats', component: StatCards, permission: 'projects.view', span: '@2xl:col-span-2 @5xl:col-span-12' },
  // Row 2 (reference layout): progress · project status · approvals
  { key: 'overallProgress', component: OverallProgressWidget, permission: 'projects.view', span: '@5xl:col-span-3' },
  { key: 'projectStatus', component: ProjectStatusWidget, permission: 'projects.view', span: '@2xl:col-span-2 @5xl:col-span-5' },
  { key: 'pendingApprovals', component: PendingApprovalsWidget, permission: 'approvals.view', span: '@5xl:col-span-4' },
  { key: 'attendance', component: AttendanceWidget, permission: 'manpower.attendance_view', span: '@container @2xl:col-span-2 @5xl:col-span-12' },
  // Row 3: alerts · overdue tasks · open issues
  { key: 'keyAlerts', component: KeyAlertsWidget, permission: 'dashboard.view', span: '@5xl:col-span-4' },
  { key: 'overdueTasks', component: OverdueTasksWidget, permission: 'tasks.view', span: '@5xl:col-span-4' },
  { key: 'openIssues', component: OpenIssuesWidget, permission: 'issues.view', span: '@2xl:col-span-2 @5xl:col-span-4' },
  // Row 4: work waiting on you · today's updates
  { key: 'pendingActions', component: PendingActionsWidget, permission: 'dashboard.view', span: '@5xl:col-span-6' },
  { key: 'todaysActivities', component: TodaysActivitiesWidget, permission: 'activity.view', span: '@5xl:col-span-6' },
  // Row 5: timeline
  { key: 'recentActivity', component: RecentActivityWidget, permission: 'activity.view', span: '@2xl:col-span-2 @5xl:col-span-12' },
]
