import { delay } from '../mocks/helpers'
import { mockProjects } from '../mocks/projects'
import { apiRequest, pick } from './apiClient'

/** Projects for the header selector (active, not archived). */
export const listProjects = pick(
  async () => {
    await delay(200)
    return mockProjects
  },
  () => apiRequest('/projects', { query: { limit: 100 } }),
)

// Project management screens always use the Server.
export const searchProjects = (query) => apiRequest('/projects', { query, withMeta: true })
export const getProject = (id) => apiRequest(`/projects/${id}`)
export const createProject = (body) => apiRequest('/projects', { method: 'POST', body })
export const updateProject = (id, body) => apiRequest(`/projects/${id}`, { method: 'PATCH', body })
export const archiveProject = (id, reason) => apiRequest(`/projects/${id}/archive`, { method: 'POST', body: reason ? { reason } : {} })
export const getProjectSummary = () => apiRequest('/projects/summary')
export const uploadProjectCover = (id, image) => apiRequest(`/projects/${id}/cover`, { method: 'PUT', body: image })
export const removeProjectCover = (id) => apiRequest(`/projects/${id}/cover`, { method: 'DELETE' })
export const fetchProjectCover = (id) => apiRequest(`/projects/${id}/cover`, { responseType: 'blob' })
export const deleteProject = (id, confirmCode) => apiRequest(`/projects/${id}`, { method: 'DELETE', body: { confirmCode } })
export const restoreProject = (id) => apiRequest(`/projects/${id}/restore`, { method: 'POST' })

export const listMembers = (projectId) => apiRequest(`/projects/${projectId}/members`)
export const addMember = (projectId, body) => apiRequest(`/projects/${projectId}/members`, { method: 'POST', body })
export const updateMember = (projectId, memberId, body) => apiRequest(`/projects/${projectId}/members/${memberId}`, { method: 'PATCH', body })
export const removeMember = (projectId, memberId) => apiRequest(`/projects/${projectId}/members/${memberId}`, { method: 'DELETE' })
export const setMemberOverrides = (projectId, memberId, overrides) =>
  apiRequest(`/projects/${projectId}/members/${memberId}/permissions`, { method: 'PUT', body: { overrides } })
