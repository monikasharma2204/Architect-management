import { env } from '../config/env'

export class ApiError extends Error {
  constructor(message, { status, code, details } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

// The short-lived access token lives in memory only; the refresh token is an httpOnly cookie.
let accessToken = null
export const setAccessToken = (token) => {
  accessToken = token
}

let refreshing = null
async function refreshAccessToken() {
  refreshing ??= fetch(`${env.apiBaseUrl}/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then(async (response) => {
      if (!response.ok) return false
      const payload = await response.json()
      setAccessToken(payload.data.accessToken)
      return true
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

/**
 * Thin fetch wrapper for the Server API.
 * Responses are `{ data, meta }`; errors are `{ error: { code, message, details } }`.
 * On a 401 it refreshes the access token once and retries.
 * Pass `withMeta: true` for paged lists to get { data, meta }.
 */
export async function apiRequest(path, { method = 'GET', query, body, signal, headers, retry = true, withMeta = false, responseType = 'json' } = {}) {
  if (!env.apiBaseUrl) {
    throw new ApiError('The Server address is not set. Add VITE_API_BASE_URL to the Admin app settings (see .env.example).', {
      code: 'CONFIG_MISSING',
    })
  }
  const url = new URL(`${env.apiBaseUrl}${path}`)
  Object.entries(query ?? {}).forEach(([key, value]) => {
    if (value != null && value !== '') url.searchParams.set(key, value)
  })

  // A Blob/File body (e.g. an image) is sent as-is with its own content type.
  const isFile = typeof Blob !== 'undefined' && body instanceof Blob
  let response
  try {
    response = await fetch(url, {
      method,
      signal,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(isFile ? { 'Content-Type': body.type } : body ? { 'Content-Type': 'application/json' } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...headers,
      },
      body: isFile ? body : body ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError('Could not reach the server. Check your connection and try again.')
  }

  if (response.status === 401 && retry && !path.startsWith('/auth/') && (await refreshAccessToken())) {
    return apiRequest(path, { method, query, body, signal, headers, retry: false, withMeta, responseType })
  }

  if (responseType === 'blob' && response.ok) return response.blob()
  const payload = response.status === 204 ? null : await response.json().catch(() => null)
  if (!response.ok) {
    const err = payload?.error ?? {}
    throw new ApiError(err.message ?? `Request failed (${response.status})`, {
      status: response.status,
      code: err.code,
      details: err.details,
    })
  }
  if (withMeta) return { data: payload?.data ?? [], meta: payload?.meta ?? null }
  // `data` can be null on purpose (e.g. no progress to show yet), so don't fall back to the whole payload.
  return payload && typeof payload === 'object' && 'data' in payload ? payload.data : payload
}

/** Picks the mock or the real implementation based on VITE_USE_MOCKS. */
export const pick = (mockFn, realFn) => (env.useMocks ? mockFn : realFn)
