/**
 * Display settings for dashboard items. The Server sends keys and counts;
 * this file decides how each key looks and where it links.
 */

/** Top statistic cards, in display order. `key` matches a field from GET /dashboard/stats. */
export const STAT_CARDS = [
  { key: 'total', label: 'Total Projects', hint: 'All ongoing and planned projects', icon: 'layers', tone: 'neutral' },
  { key: 'active', label: 'Active Projects', hint: 'Currently under execution', icon: 'hard-hat', tone: 'success' },
  { key: 'startingSoon', label: 'Starting Soon', hint: 'Scheduled to begin shortly', icon: 'calendar-clock', tone: 'warning' },
  { key: 'nearCompletion', label: 'Near Completion', hint: 'In the final stage of work', icon: 'flag', tone: 'bronze' },
  { key: 'completed', label: 'Completed Projects', hint: 'Handed over projects', icon: 'check-circle', tone: 'success' },
]

/** Pending Actions. `key` matches an item from GET /dashboard/pending-actions. */
export const PENDING_ACTIONS = {
  review_drawings: { verb: 'Review', noun: ['drawing', 'drawings'], icon: 'drawing', to: '/drawings?tab=review', permission: 'drawings.approve' },
  approve_tasks: { verb: 'Approve', noun: ['task', 'tasks'], icon: 'check-square', to: '/tasks', permission: 'tasks.approve' },
  close_issues: { verb: 'Close', noun: ['issue', 'issues'], icon: 'alert', to: '/issues', permission: 'issues.close' },
  process_purchase_orders: { verb: 'Process', noun: ['purchase order', 'purchase orders'], icon: 'cart', to: '/procurement', permission: 'procurement.process' },
  approve_users: { verb: 'Approve', noun: ['new user', 'new users'], icon: 'user-check', to: '/users?status=pending', permission: 'users.approve' },
}

/** Icons for activity feed items (Today's Activities and Recent Activity). */
export const ACTIVITY_TYPES = {
  drawing_uploaded: { icon: 'drawing', tone: 'bronze' },
  dsr_submitted: { icon: 'clipboard', tone: 'bronze' },
  manpower_updated: { icon: 'users', tone: 'bronze' },
  issue_raised: { icon: 'alert', tone: 'warning' },
  task_completed: { icon: 'check-circle', tone: 'success' },
  po_approved: { icon: 'file-check', tone: 'success' },
}

/** Icon and module link for each approval type. */
export const APPROVAL_TYPES = {
  drawing: { icon: 'drawing', label: 'Drawing', to: (item) => (item.documentId ? `/drawings/${item.documentId}` : '/drawings?tab=review') },
  purchase_order: { icon: 'cart', label: 'Purchase order', to: () => '/procurement' },
  material_request: { icon: 'cubes', label: 'Material request', to: () => '/materials' },
  change_request: { icon: 'swap', label: 'Change request', to: (item) => (item.projectId ? `/projects/${item.projectId}` : '/projects') },
  task: { icon: 'check-square', label: 'Task', to: () => '/tasks' },
}

/** Project health label -> badge and bar colour. The Server decides the health. */
export const HEALTH = {
  on_track: { label: 'On Track', tone: 'success' },
  at_risk: { label: 'At Risk', tone: 'warning' },
  delayed: { label: 'Delayed', tone: 'danger' },
  not_started: { label: 'Not Started', tone: 'info' },
}

export const SEVERITY = {
  high: { label: 'High', tone: 'danger' },
  medium: { label: 'Medium', tone: 'warning' },
  low: { label: 'Low', tone: 'info' },
}

export const ALERT_TONES = {
  danger: { icon: 'alert', classes: 'bg-danger-soft/70 text-danger' },
  warning: { icon: 'clock', classes: 'bg-warning-soft/80 text-warning' },
  info: { icon: 'info', classes: 'bg-info-soft text-info' },
}
