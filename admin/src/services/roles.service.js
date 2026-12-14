import { apiRequest } from './apiClient'

export const listRoles = (scope) => apiRequest('/roles', { query: { scope } })
export const createRole = (body) => apiRequest('/roles', { method: 'POST', body })
export const updateRole = (id, body) => apiRequest(`/roles/${id}`, { method: 'PATCH', body })
export const deleteRole = (id) => apiRequest(`/roles/${id}`, { method: 'DELETE' })
export const setRolePermissions = (id, permissionKeys) => apiRequest(`/roles/${id}/permissions`, { method: 'PUT', body: { permissionKeys } })

/** Modules with their permissions (the catalogue the role editor is built from). */
export const listPermissionCatalogue = () => apiRequest('/modules')
