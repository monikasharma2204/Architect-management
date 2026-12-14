import { delay } from '../mocks/helpers'
import { mockSession } from '../mocks/session'
import { apiRequest, pick, setAccessToken } from './apiClient'

/** Current user, their effective permission keys and enabled modules. */
export const getSession = pick(
  async () => {
    await delay(200)
    return structuredClone(mockSession)
  },
  () => apiRequest('/me'),
)

export const signIn = pick(
  async () => {
    await delay(300)
  },
  async (credentials) => {
    const { accessToken } = await apiRequest('/auth/login', { method: 'POST', body: credentials })
    setAccessToken(accessToken)
  },
)

export const signOut = pick(
  async () => {
    await delay(150)
  },
  async () => {
    await apiRequest('/auth/logout', { method: 'POST' }).catch(() => {})
    setAccessToken(null)
  },
)

/** Changes the signed-in user's password; the Server returns a fresh access token. */
export const changePassword = async (body) => {
  const { accessToken } = await apiRequest('/auth/change-password', { method: 'POST', body })
  setAccessToken(accessToken)
}
