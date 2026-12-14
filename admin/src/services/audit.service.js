import { apiRequest } from './apiClient'

export const listAuditLogs = (query) => apiRequest('/audit-logs', { query, withMeta: true })
