import { formatDate } from '../utils/date'
import { daysFromToday, minutesAgo } from './helpers'

/** Overall progress (GET /dashboard/progress): average of active projects' progress, plus real task counts. */
export const mockProgress = {
  all: {
    overall: 52,
    projectCount: 3,
    segments: [
      { key: 'completed', label: 'Completed', value: 52 },
      { key: 'remaining', label: 'Remaining', value: 48 },
    ],
    tasks: { total: 12, done: 5, inProgress: 4, notStarted: 3 },
  },
}

export const mockApprovals = () => [
  { id: 'ap-1', projectId: 'p-a', type: 'drawing', title: 'Drawing – Plumbing Layout (V8)', site: 'Site A', requestedBy: 'Architect Team', createdAt: daysFromToday(-1), canDecide: true, action: 'review' },
  { id: 'ap-2', projectId: 'p-c', type: 'purchase_order', title: 'Purchase Order – PO-278', site: 'Site C', amount: 1875000, action: 'review' },
  { id: 'ap-3', projectId: 'p-b', type: 'material_request', title: 'Material Request – Steel (12 MT)', site: 'Site B', meta: `Required by ${formatDate(daysFromToday(2))}`, action: 'approve' },
  { id: 'ap-4', projectId: 'p-a', type: 'change_request', title: 'Change Request – Wall Layout', site: 'Site A', meta: 'Revised scope and cost', action: 'review' },
  { id: 'ap-5', projectId: 'p-d', type: 'drawing', title: 'Drawing – Facade Elevation (V3)', site: 'Site D', meta: `Uploaded ${formatDate(daysFromToday(-2))}`, action: 'review' },
  { id: 'ap-6', projectId: 'p-b', type: 'purchase_order', title: 'Purchase Order – PO-281', site: 'Site B', amount: 240000, action: 'review' },
]

/** Counts per pending action (GET /dashboard/pending-actions). Labels live in config/dashboard.js. */
export const mockPendingActions = [
  { key: 'review_drawings', projectId: 'p-a', count: 2 },
  { key: 'review_drawings', projectId: 'p-d', count: 2 },
  { key: 'approve_tasks', projectId: 'p-b', count: 2 },
  { key: 'approve_tasks', projectId: 'p-c', count: 1 },
  { key: 'close_issues', projectId: 'p-a', count: 1 },
  { key: 'close_issues', projectId: 'p-b', count: 1 },
  { key: 'process_purchase_orders', projectId: 'p-c', count: 1 },
]

/** Today's feed (GET /dashboard/today). `at` is an ISO timestamp; the UI shows "3m ago". */
export const mockTodaysActivities = () => [
  { id: 'td-1', projectId: 'p-a', type: 'drawing_uploaded', title: '8 new drawings uploaded', site: 'Site A', at: minutesAgo(3) },
  { id: 'td-2', projectId: 'p-a', type: 'dsr_submitted', title: 'DSR submitted', site: 'Site A', at: minutesAgo(15) },
  { id: 'td-3', projectId: 'p-b', type: 'manpower_updated', title: 'Manpower updated', site: 'Site B', at: minutesAgo(30) },
  { id: 'td-4', projectId: 'p-c', type: 'issue_raised', title: 'Issue raised (Electrical)', site: 'Site C', at: minutesAgo(45) },
]

/** GET /dashboard/alerts. Severity and wording come from the Server. */
export const mockAlerts = [
  { id: 'al-1', projectId: 'p-b', severity: 'danger', title: '1 Project At Risk', detail: 'Site B – Progress below planned (41%)', to: '/projects' },
  { id: 'al-2', projectId: null, severity: 'warning', title: '5 Overdue Tasks', detail: 'Across 2 projects (Site B, Site C)', to: '/tasks' },
  { id: 'al-3', projectId: null, severity: 'info', title: '6 Pending Approvals', detail: 'Drawings, POs and material requests', to: '/projects' },
]

export const mockOverdueTasks = () => [
  { id: 'tk-1', projectId: 'p-b', title: 'Complete ground floor wiring', site: 'Site B', dueDate: daysFromToday(-3) },
  { id: 'tk-2', projectId: 'p-c', title: 'MEP coordination – First floor', site: 'Site C', dueDate: daysFromToday(-2) },
  { id: 'tk-3', projectId: 'p-a', title: 'Submit revised ceiling drawings', site: 'Site A', dueDate: daysFromToday(-4) },
  { id: 'tk-4', projectId: 'p-b', title: 'Waterproofing of terrace', site: 'Site B', dueDate: daysFromToday(-1) },
  { id: 'tk-5', projectId: 'p-c', title: 'Shop drawing sign-off – Racks', site: 'Site C', dueDate: daysFromToday(-1) },
]

export const mockOpenIssues = () => [
  { id: 'is-1', projectId: 'p-b', title: 'Water seepage in basement', site: 'Site B', raisedAt: daysFromToday(-2), severity: 'high' },
  { id: 'is-2', projectId: 'p-a', title: 'HVAC duct clash with beam', site: 'Site A', raisedAt: daysFromToday(-3), severity: 'medium' },
  { id: 'is-3', projectId: 'p-c', title: 'Material delivery delay (Tiles)', site: 'Site C', raisedAt: daysFromToday(-4), severity: 'medium' },
  { id: 'is-4', projectId: 'p-c', title: 'Electrical panel location change', site: 'Site C', raisedAt: daysFromToday(0), severity: 'low' },
  { id: 'is-5', projectId: 'p-d', title: 'Glass delivery damaged', site: 'Site D', raisedAt: daysFromToday(-1), severity: 'medium' },
  { id: 'is-6', projectId: 'p-b', title: 'Neighbour boundary wall crack', site: 'Site B', raisedAt: daysFromToday(-5), severity: 'high' },
  { id: 'is-7', projectId: 'p-a', title: 'Signage size confirmation', site: 'Site A', raisedAt: daysFromToday(-6), severity: 'low' },
]

/** GET /activity — the latest events across modules. */
export const mockRecentActivity = () => [
  { id: 'ra-1', projectId: 'p-a', type: 'drawing_uploaded', title: 'New drawing uploaded', detail: 'Site A – Electrical Layout (V8)', at: minutesAgo(120) },
  { id: 'ra-2', projectId: 'p-b', type: 'task_completed', title: 'Task completed', detail: 'Site B – Plumbing line installation', at: minutesAgo(240) },
  { id: 'ra-3', projectId: 'p-a', type: 'manpower_updated', title: 'Manpower updated', detail: 'Site A – Total strength: 59', at: minutesAgo(300) },
  { id: 'ra-4', projectId: 'p-c', type: 'issue_raised', title: 'Issue raised', detail: 'Site C – Material delay (Tiles)', at: minutesAgo(360) },
  { id: 'ra-5', projectId: 'p-a', type: 'po_approved', title: 'Purchase Order approved', detail: 'PO-276 – Site A (₹ 12,40,000)', at: minutesAgo(420) },
]
