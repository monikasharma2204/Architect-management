import { daysFromToday } from './helpers'

/**
 * Shape of GET /projects (summary fields). `isStartingSoon` and `isNearCompletion`
 * are worked out by the Server, so the UI never applies those rules itself.
 */
export const mockProjects = [
  { id: 'p-a', code: 'AC-101', name: 'Site A – Showroom', type: 'Commercial', status: 'active', health: 'on_track', progress: 72, isStartingSoon: false, isNearCompletion: false, thumbnailUrl: null },
  { id: 'p-b', code: 'AC-102', name: 'Site B – Residence', type: 'Residential', status: 'active', health: 'at_risk', progress: 41, isStartingSoon: false, isNearCompletion: false, thumbnailUrl: null },
  { id: 'p-c', code: 'AC-103', name: 'Site C – Industrial', type: 'Industrial', status: 'active', health: 'delayed', progress: 28, isStartingSoon: false, isNearCompletion: false, thumbnailUrl: null },
  { id: 'p-d', code: 'AC-104', name: 'Site D – Retail', type: 'Retail', status: 'active', health: 'on_track', progress: 88, isStartingSoon: false, isNearCompletion: true, thumbnailUrl: null },
  { id: 'p-e', code: 'AC-105', name: 'Site E – Office Fit-out', type: 'Commercial', status: 'planned', health: 'not_started', progress: 0, startDate: daysFromToday(9), isStartingSoon: true, isNearCompletion: false, thumbnailUrl: null },
  { id: 'p-f', code: 'AC-106', name: 'Site F – Villa', type: 'Residential', status: 'planned', health: 'not_started', progress: 0, startDate: daysFromToday(21), isStartingSoon: true, isNearCompletion: false, thumbnailUrl: null },
]
