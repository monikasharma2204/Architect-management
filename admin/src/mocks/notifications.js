import { minutesAgo } from './helpers'

export const mockNotifications = () => [
  { id: 'n-1', title: 'Drawing awaiting review', body: 'Plumbing Layout (V8) – Site A', at: minutesAgo(5), readAt: null, to: '/drawings' },
  { id: 'n-2', title: 'Material request', body: 'Steel (12 MT) – Site B', at: minutesAgo(50), readAt: null, to: '/materials' },
  { id: 'n-3', title: 'Issue raised', body: 'Electrical – Site C', at: minutesAgo(45), readAt: null, to: '/issues' },
  { id: 'n-4', title: 'DSR submitted', body: 'Site A – Daily report', at: minutesAgo(15), readAt: minutesAgo(10), to: '/daily-site-reports' },
]
