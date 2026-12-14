import { delay } from '../mocks/helpers'
import { mockNotifications } from '../mocks/notifications'
import { apiRequest, pick } from './apiClient'

export const listNotifications = pick(
  async () => {
    await delay(250)
    return mockNotifications()
  },
  () => apiRequest('/notifications', { query: { limit: 10 } }),
)

export const markAllNotificationsRead = pick(
  async () => {
    await delay(150)
  },
  () => apiRequest('/notifications/read-all', { method: 'POST' }),
)
