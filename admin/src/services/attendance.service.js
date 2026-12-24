import { apiRequest } from './apiClient'

// Own attendance. The Server decides the date, the time and the person.
export const getMyAttendance = () => apiRequest('/attendance/me')
export const checkIn = (projectId) => apiRequest('/attendance/me/check-in', { method: 'POST', body: { projectId } })
export const checkOut = () => apiRequest('/attendance/me/check-out', { method: 'POST' })
export const getMyHistory = (month) => apiRequest('/attendance/me/history', { query: { month } })
export const requestCorrection = (body) => apiRequest('/attendance/me/corrections', { method: 'POST', body })

// Team attendance
export const listAttendance = (query) => apiRequest('/attendance', { query, withMeta: true })
export const listCorrections = (query) => apiRequest('/attendance/corrections', { query, withMeta: true })
export const approveCorrection = (id, note) => apiRequest(`/attendance/corrections/${id}/approve`, { method: 'POST', body: { note } })
export const rejectCorrection = (id, note) => apiRequest(`/attendance/corrections/${id}/reject`, { method: 'POST', body: { note } })

// Working hours
export const getPolicies = () => apiRequest('/attendance/policies')
export const saveDefaultPolicy = (body) => apiRequest('/attendance/policies/default', { method: 'PUT', body })
export const saveProjectPolicy = (projectId, body) => apiRequest(`/attendance/policies/projects/${projectId}`, { method: 'PUT', body })
export const clearProjectPolicy = (projectId) => apiRequest(`/attendance/policies/projects/${projectId}`, { method: 'DELETE' })
