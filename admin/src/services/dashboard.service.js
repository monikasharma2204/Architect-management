import * as mock from '../mocks/dashboard'
import { delay, forProject } from '../mocks/helpers'
import { mockProjects } from '../mocks/projects'
import { apiRequest, pick } from './apiClient'

/**
 * One function per dashboard widget, each matching one Server endpoint
 * (GET /dashboard/<name>?projectId=). Mock versions return the same shapes.
 */
const get = (name) => (projectId) =>
  apiRequest(`/dashboard/${name}`, { query: { projectId: projectId === 'all' ? undefined : projectId } })

export const getStats = pick(async (projectId) => {
  await delay()
  const projects = forProject(mockProjects.map((p) => ({ ...p, projectId: p.id })), projectId)
  return {
    total: projects.length,
    active: projects.filter((p) => p.status === 'active').length,
    startingSoon: projects.filter((p) => p.isStartingSoon).length,
    nearCompletion: projects.filter((p) => p.isNearCompletion).length,
    completed: projects.filter((p) => p.status === 'completed').length,
  }
}, get('stats'))

export const getProgress = pick(async (projectId) => {
  await delay()
  if (projectId && projectId !== 'all') {
    const project = mockProjects.find((p) => p.id === projectId)
    if (!project || project.status !== 'active') return null
    const done = project.progress
    return {
      overall: done,
      segments: [
        { key: 'completed', label: 'Completed', value: done },
        { key: 'in_progress', label: 'In Progress', value: Math.round((100 - done) * 0.6) },
        { key: 'pending', label: 'Pending / Yet to Start', value: 100 - done - Math.round((100 - done) * 0.6) },
      ],
    }
  }
  return mock.mockProgress.all
}, get('progress'))

export const getProjectStatus = pick(async (projectId) => {
  await delay()
  return forProject(
    mockProjects.filter((p) => p.status === 'active').map((p) => ({ ...p, projectId: p.id })),
    projectId,
  )
}, get('project-status'))

export const getPendingApprovals = pick(async (projectId) => {
  await delay()
  const items = forProject(mock.mockApprovals(), projectId)
  return { total: items.length, items: items.slice(0, 4) }
}, get('pending-approvals'))

export const getPendingActions = pick(async (projectId) => {
  await delay()
  const totals = {}
  forProject(mock.mockPendingActions, projectId).forEach(({ key, count }) => {
    totals[key] = (totals[key] ?? 0) + count
  })
  return Object.entries(totals).map(([key, count]) => ({ key, count }))
}, get('pending-actions'))

export const getTodaysActivities = pick(async (projectId) => {
  await delay()
  return forProject(mock.mockTodaysActivities(), projectId)
}, get('today'))

export const getAlerts = pick(async (projectId) => {
  await delay()
  return projectId && projectId !== 'all'
    ? mock.mockAlerts.filter((a) => a.projectId === projectId)
    : mock.mockAlerts
}, get('alerts'))

export const getOverdueTasks = pick(async (projectId) => {
  await delay()
  const items = forProject(mock.mockOverdueTasks(), projectId)
  return { total: items.length, items: items.slice(0, 3) }
}, get('overdue-tasks'))

export const getOpenIssues = pick(async (projectId) => {
  await delay()
  const items = forProject(mock.mockOpenIssues(), projectId)
  return { total: items.length, items: items.slice(0, 3) }
}, get('open-issues'))

export const getRecentActivity = pick(async (projectId) => {
  await delay()
  return forProject(mock.mockRecentActivity(), projectId)
}, (projectId) => apiRequest('/activity', { query: { projectId: projectId === 'all' ? undefined : projectId, limit: 5 } }))
