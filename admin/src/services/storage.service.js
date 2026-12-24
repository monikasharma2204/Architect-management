import { apiRequest } from './apiClient'

// The Google Drive accounts that hold a project's files. Always uses the Server (no mock data).
const base = (projectId) => `/projects/${projectId}/storage`
const connection = (projectId, id) => `${base(projectId)}/connections/${id}`

export const getStorageStatus = (projectId) => apiRequest(base(projectId))
/**
 * Address of Google's sign-in. `returnTo`: the page Google sends the person back to ('project' or 'drawings').
 * `connectionId`: reconnect that account; without it a new account is added.
 */
export const startStorageConnect = (projectId, { returnTo = 'project', connectionId } = {}) =>
  apiRequest(`${base(projectId)}/google/connect`, { method: 'POST', body: { returnTo, connectionId } })
export const checkStorage = (projectId, id) => apiRequest(`${connection(projectId, id)}/check`, { method: 'POST' })
export const setPrimaryStorage = (projectId, id) => apiRequest(`${connection(projectId, id)}/primary`, { method: 'POST' })
export const setStorageUploads = (projectId, id, acceptsUploads) => apiRequest(connection(projectId, id), { method: 'PATCH', body: { acceptsUploads } })
export const disconnectStorage = (projectId, id, confirmCode) => apiRequest(connection(projectId, id), { method: 'DELETE', body: { confirmCode } })
