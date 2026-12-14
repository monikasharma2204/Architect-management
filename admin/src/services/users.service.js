import { apiRequest } from './apiClient'

/** Users & Access. These screens always use the Server (no mock data). */
export const listUsers = (query) => apiRequest('/users', { query, withMeta: true })
export const getUser = (id) => apiRequest(`/users/${id}`)
export const listUserOptions = (search) => apiRequest('/users/options', { query: { search } })
export const createUser = (body) => apiRequest('/users', { method: 'POST', body })
export const updateUser = (id, body) => apiRequest(`/users/${id}`, { method: 'PATCH', body })
export const setUserRoles = (id, roleIds) => apiRequest(`/users/${id}/roles`, { method: 'PUT', body: { roleIds } })
export const resetUserPassword = (id, password) => apiRequest(`/users/${id}/reset-password`, { method: 'POST', body: { password } })

/** transition: approve | suspend | reactivate | deactivate */
export const changeUserStatus = (id, transition, reason) =>
  apiRequest(`/users/${id}/${transition}`, { method: 'POST', body: reason ? { reason } : {} })
