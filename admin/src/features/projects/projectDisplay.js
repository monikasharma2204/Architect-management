import { formatDate } from '../../utils/date'

/** "Jaipur, Rajasthan", falling back to the site address. */
export const projectPlace = (p) => [p.city, p.state].filter(Boolean).join(', ') || p.location || ''

/** "01 Aug 2026 – 31 Mar 2027" */
export function projectDates(p) {
  if (!p.startDate && !p.plannedEndDate) return 'Dates not set'
  return `${p.startDate ? formatDate(p.startDate) : 'Start not set'} – ${p.plannedEndDate ? formatDate(p.plannedEndDate) : 'End not set'}`
}

/** Progress bar colour: green on track or completed, amber at risk, red delayed, bronze when health is not set. */
export function progressTone(p) {
  if (p.status === 'completed' || p.health === 'on_track') return 'success'
  if (p.health === 'at_risk') return 'warning'
  if (p.health === 'delayed') return 'danger'
  return 'bronze'
}

/** Quick links on each project card: the module page opens with this project selected in the header. */
export const PROJECT_LINKS = [
  { key: 'overview', label: 'Overview', icon: 'lucide-chart-column' },
  { key: 'documents', label: 'Documents', icon: 'lucide-file-text', path: '/drawings', permission: 'drawings.view' },
  { key: 'tasks', label: 'Tasks', icon: 'lucide-square-check-big', path: '/tasks', permission: 'tasks.view' },
  { key: 'manpower', label: 'Manpower', icon: 'lucide-users', path: '/manpower', permission: 'manpower.attendance_view' },
]
