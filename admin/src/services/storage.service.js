import { apiRequest } from './apiClient'

// A project's Google Drive connection. Always uses the Server (no mock data).
export const getStorageStatus = (projectId) => apiRequest(`/projects/${projectId}/storage`)
export const startStorageConnect = (projectId) => apiRequest(`/projects/${projectId}/storage/google/connect`, { method: 'POST' })
export const checkStorage = (projectId) => apiRequest(`/projects/${projectId}/storage/check`, { method: 'POST' })
export const disconnectStorage = (projectId, confirmCode) =>
  apiRequest(`/projects/${projectId}/storage`, { method: 'DELETE', body: { confirmCode } })
