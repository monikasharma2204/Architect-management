import { CodeChallengeMethod, OAuth2Client } from 'google-auth-library'
import { env } from '../../config/env.js'
import { StorageAuthError, StorageQuotaError, StorageSessionExpiredError, StorageUnavailableError } from './errors.js'

/**
 * Google Drive storage. Each project connects its own Google accounts (OAuth, done by the Principal
 * Admin or someone they allow). Only the `drive.file` scope is asked for: the app sees just the files and folders it
 * created, never the rest of that Drive. Tokens never leave the Server.
 */
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
const SCOPES = [DRIVE_SCOPE, 'openid', 'email']
const DRIVE = 'https://www.googleapis.com/drive/v3'
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files'
const FILE_FIELDS = 'id,md5Checksum,size'
const FOLDER = 'application/vnd.google-apps.folder'

const newClient = () => new OAuth2Client(env.GOOGLE_OAUTH_CLIENT_ID, env.GOOGLE_OAUTH_CLIENT_SECRET, env.GOOGLE_OAUTH_REDIRECT_URI)

function clientFor(refreshToken) {
  const client = newClient()
  client.setCredentials({ refresh_token: refreshToken })
  return client
}

const QUOTA_REASONS = ['storageQuotaExceeded', 'quotaExceeded']

/** Turns Google errors into the kinds the app handles. */
function translate(error) {
  const status = error?.response?.status ?? error?.status
  const reason = error?.response?.data?.error ?? error?.message ?? ''
  const details = error?.response?.data?.error?.errors ?? []
  if (details.some((d) => QUOTA_REASONS.includes(d?.reason))) return new StorageQuotaError()
  if (reason === 'invalid_grant' || String(reason).includes('invalid_grant') || status === 401) return new StorageAuthError()
  return new StorageUnavailableError()
}

async function call(refreshToken, options) {
  try {
    const response = await clientFor(refreshToken).request({ retry: true, ...options })
    return response.data
  } catch (error) {
    if (error?.response?.status === 404) return null
    throw translate(error)
  }
}

export const googleDrive = {
  name: 'google_drive',

  isConfigured: () => Boolean(env.GOOGLE_OAUTH_CLIENT_ID && env.GOOGLE_OAUTH_CLIENT_SECRET && env.GOOGLE_OAUTH_REDIRECT_URI && env.STORAGE_TOKEN_KEY),

  createVerifier: () => newClient().generateCodeVerifierAsync(),

  authUrl: ({ state, codeChallenge }) =>
    newClient().generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent select_account', // always returns a refresh token, always shows the account chooser
      scope: SCOPES,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: CodeChallengeMethod.S256,
    }),

  /** Exchanges the code from Google's redirect. Returns the refresh token and who signed in. */
  async exchangeCode({ code, codeVerifier }) {
    const client = newClient()
    let tokens
    try {
      ;({ tokens } = await client.getToken({ code, codeVerifier }))
    } catch (error) {
      throw translate(error)
    }
    if (!tokens.refresh_token || !tokens.id_token) throw new StorageAuthError('Google did not return a usable sign-in. Please try again.')
    const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: env.GOOGLE_OAUTH_CLIENT_ID })
    const payload = ticket.getPayload()
    return {
      refreshToken: tokens.refresh_token,
      accountEmail: payload.email,
      accountSubject: payload.sub,
      scopes: tokens.scope ?? '',
    }
  },

  async createFolder(refreshToken, { name, parentId }) {
    const data = await call(refreshToken, {
      url: `${DRIVE}/files`,
      method: 'POST',
      params: { fields: 'id' },
      data: { name, mimeType: FOLDER, ...(parentId ? { parents: [parentId] } : {}) },
    })
    return data.id
  },

  /** True when the folder still exists and is not in the Trash. Throws StorageAuthError when the sign-in is dead. */
  async folderExists(refreshToken, folderId) {
    const data = await call(refreshToken, { url: `${DRIVE}/files/${encodeURIComponent(folderId)}`, params: { fields: 'id,trashed' } })
    return Boolean(data && !data.trashed)
  },

  /** True when this account holds the file (in the Trash too). The drive.file scope hides everyone else's files. */
  async hasFile(refreshToken, fileId) {
    return Boolean(await call(refreshToken, { url: `${DRIVE}/files/${encodeURIComponent(fileId)}`, params: { fields: 'id' } }))
  },

  /**
   * Opens a Drive resumable upload session and returns its address. The address itself grants
   * upload rights for about a week, so it is stored encrypted and never sent to the browser.
   */
  async startResumable(refreshToken, { name, parentId, mimeType, size }) {
    try {
      const response = await clientFor(refreshToken).request({
        url: UPLOAD,
        method: 'POST',
        params: { uploadType: 'resumable', fields: FILE_FIELDS },
        headers: { 'X-Upload-Content-Type': mimeType, 'X-Upload-Content-Length': String(size) },
        data: { name, parents: [parentId], mimeType },
        retry: true,
      })
      const location = response.headers?.location ?? response.headers?.get?.('location')
      if (!location) throw new StorageUnavailableError()
      return location
    } catch (error) {
      if (error instanceof StorageUnavailableError) throw error
      throw translate(error)
    }
  },

  /**
   * Sends bytes [start, start + body.length) of `total`. Returns { done: false, received } while
   * more is needed (received = bytes Drive holds), or { done: true, file: { id, md5Checksum, size } }.
   */
  async uploadChunk(sessionUri, { start, total, body }) {
    const end = start + body.length - 1
    return resumableCall(sessionUri, { method: 'PUT', headers: { 'Content-Range': `bytes ${start}-${end}/${total}` }, body })
  },

  /** Asks Drive how many bytes of an interrupted upload it already has. */
  queryOffset(sessionUri, { total }) {
    return resumableCall(sessionUri, { method: 'PUT', headers: { 'Content-Range': `bytes */${total}` } })
  },

  /** Abandons an unfinished upload session (Drive discards the partial bytes). */
  async cancelResumable(sessionUri) {
    try {
      await fetch(sessionUri, { method: 'DELETE' })
    } catch {
      // Sessions expire on their own after a week.
    }
  },

  /** Readable stream of a file's bytes, or null when Drive no longer has it. */
  async openFile(refreshToken, fileId) {
    try {
      const response = await clientFor(refreshToken).request({
        url: `${DRIVE}/files/${encodeURIComponent(fileId)}`,
        params: { alt: 'media' },
        responseType: 'stream',
        retry: true,
      })
      return response.data
    } catch (error) {
      if (error?.response?.status === 404) return null
      // Google's virus scan flagged the file. The app never sets acknowledgeAbuse, so it is not served.
      const reasons = error?.response?.data?.error?.errors?.map((e) => e.reason) ?? []
      if (reasons.includes('cannotDownloadAbusiveFile')) {
        throw new StorageUnavailableError('Google Drive flagged this file as possibly harmful, so it cannot be downloaded. Please tell the Principal Admin.')
      }
      throw translate(error)
    }
  },

  /** Moves a file to the Drive Trash (recoverable there for 30 days). */
  async trashFile(refreshToken, fileId) {
    await call(refreshToken, { url: `${DRIVE}/files/${encodeURIComponent(fileId)}`, method: 'PATCH', params: { fields: 'id' }, data: { trashed: true } })
  },

  /** Takes a file back out of the Drive Trash. False when Drive no longer has it (Trash emptied, or past 30 days). */
  async untrashFile(refreshToken, fileId) {
    const data = await call(refreshToken, {
      url: `${DRIVE}/files/${encodeURIComponent(fileId)}`,
      method: 'PATCH',
      params: { fields: 'id,trashed' },
      data: { trashed: false },
    })
    return Boolean(data && !data.trashed)
  },

  /**
   * The account's storage in bytes: { limit, usage }. `limit` is null when Google reports none.
   * Allowed with the drive.file scope. Usage covers the whole account (Gmail and Photos too) and the Trash.
   */
  async getQuota(refreshToken) {
    const data = await call(refreshToken, { url: `${DRIVE}/about`, params: { fields: 'storageQuota(limit,usage)' } })
    const quota = data?.storageQuota ?? {}
    return { limit: quota.limit != null ? Number(quota.limit) : null, usage: Number(quota.usage ?? 0) }
  },

  /** Best effort: tells Google to forget the token. */
  async revoke(refreshToken) {
    try {
      await newClient().revokeToken(refreshToken)
    } catch {
      // Already revoked or Google unreachable; the token is deleted on our side anyway.
    }
  },
}

/** One request to a resumable session address (the address carries its own authorisation). */
async function resumableCall(sessionUri, { method, headers, body }) {
  let response
  try {
    response = await fetch(sessionUri, { method, headers, body })
  } catch {
    throw new StorageUnavailableError()
  }
  if (response.status === 200 || response.status === 201) {
    const file = await response.json()
    return { done: true, file: { id: file.id, md5Checksum: file.md5Checksum ?? null, size: Number(file.size ?? 0) } }
  }
  if (response.status === 308) {
    const range = response.headers.get('range') // "bytes=0-1234"
    const received = range ? Number(range.split('-')[1]) + 1 : 0
    return { done: false, received }
  }
  if (response.status === 404 || response.status === 410) throw new StorageSessionExpiredError()
  if (response.status === 401) throw new StorageAuthError()
  if (response.status === 403) {
    const body = await response.json().catch(() => null)
    const reasons = body?.error?.errors?.map((e) => e.reason) ?? []
    if (reasons.some((r) => QUOTA_REASONS.includes(r))) throw new StorageQuotaError()
    throw new StorageAuthError()
  }
  throw new StorageUnavailableError()
}
