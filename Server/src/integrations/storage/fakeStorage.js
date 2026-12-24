import { randomUUID } from 'node:crypto'
import { createHash } from 'node:crypto'
import { Readable } from 'node:stream'
import { StorageAuthError, StorageQuotaError, StorageSessionExpiredError, StorageUnavailableError } from './errors.js'

/**
 * In-memory stand-in for Google Drive, used by automated tests (STORAGE_DRIVER=fake).
 * The "authorisation code" is `fake:<accountId>:<email>`; a code of `fake:bad` fails like a
 * cancelled sign-in. Refresh tokens listed in `revoked` behave like a revoked Google sign-in.
 */
const folders = new Map()
const sessions = new Map()
const files = new Map()
/**
 * Test controls: `revoked` refresh tokens fail like a revoked sign-in; `keepOnly` makes the next
 * chunk store only that many bytes (a connection dropped mid-chunk). `quotaOf` sets one account's space;
 * accounts in `full` refuse new files. Like Google, `revoke` withdraws the whole account's access.
 */
export const fakeState = { folders, sessions, files, revoked: new Set(), log: [], keepOnly: null, quota: { limit: 15 * 1024 ** 3, usage: 0 }, quotaOf: new Map(), full: new Set() }

/** Tokens are `refresh-<account>-<uuid>`. Each account sees only its own files, as in Google Drive. */
const owner = (token) => token.slice('refresh-'.length, -37)
const checkSignIn = (token) => {
  if (fakeState.revoked.has(token) || fakeState.revoked.has(owner(token))) throw new StorageAuthError()
}

export const fakeStorage = {
  name: 'google_drive',
  isConfigured: () => true,
  createVerifier: async () => ({ codeVerifier: `verifier-${randomUUID()}`, codeChallenge: 'challenge' }),
  authUrl: ({ state }) => `https://accounts.example.test/o/oauth2/auth?state=${encodeURIComponent(state)}`,

  async exchangeCode({ code }) {
    const [, subject, email] = String(code).split(':')
    if (!subject || !email) throw new StorageAuthError('Google did not return a usable sign-in. Please try again.')
    fakeState.revoked.delete(subject) // signing in again gives the app access again
    return { refreshToken: `refresh-${subject}-${randomUUID()}`, accountEmail: email, accountSubject: subject, scopes: 'drive.file openid email' }
  },

  async createFolder(refreshToken, { name, parentId }) {
    checkSignIn(refreshToken)
    const id = `folder-${randomUUID()}`
    folders.set(id, { owner: owner(refreshToken), name, parentId: parentId ?? null, trashed: false })
    fakeState.log.push({ op: 'createFolder', name })
    return id
  },

  async folderExists(refreshToken, folderId) {
    checkSignIn(refreshToken)
    const folder = folders.get(folderId)
    return Boolean(folder && folder.owner === owner(refreshToken) && !folder.trashed)
  },

  async hasFile(refreshToken, fileId) {
    checkSignIn(refreshToken)
    const file = files.get(fileId)
    return Boolean(file && !file.purged && file.owner === owner(refreshToken))
  },

  async startResumable(refreshToken, { name, parentId, mimeType, size }) {
    checkSignIn(refreshToken)
    if (fakeState.full.has(owner(refreshToken))) throw new StorageQuotaError()
    if (folders.get(parentId)?.owner !== owner(refreshToken)) throw new StorageUnavailableError()
    const uri = `https://upload.example.test/session/${randomUUID()}`
    sessions.set(uri, { owner: owner(refreshToken), name, parentId, mimeType, total: size, parts: [], received: 0 })
    return uri
  },

  async uploadChunk(sessionUri, { start, total, body }) {
    const session = sessions.get(sessionUri)
    if (!session) throw new StorageSessionExpiredError()
    if (start !== session.received || total !== session.total) return { done: false, received: session.received }
    const kept = fakeState.keepOnly == null ? body : body.subarray(0, fakeState.keepOnly)
    fakeState.keepOnly = null
    session.parts.push(Buffer.from(kept))
    session.received += kept.length
    if (session.received < session.total) return { done: false, received: session.received }
    const data = Buffer.concat(session.parts)
    const id = `file-${randomUUID()}`
    files.set(id, { owner: session.owner, name: session.name, parentId: session.parentId, mimeType: session.mimeType, data, trashed: false })
    sessions.delete(sessionUri)
    return { done: true, file: { id, md5Checksum: createHash('md5').update(data).digest('hex'), size: data.length } }
  },

  async queryOffset(sessionUri) {
    const session = sessions.get(sessionUri)
    if (!session) throw new StorageSessionExpiredError()
    return { done: false, received: session.received }
  },

  async cancelResumable(sessionUri) {
    sessions.delete(sessionUri)
  },

  async openFile(refreshToken, fileId) {
    checkSignIn(refreshToken)
    const file = files.get(fileId)
    return file && file.owner === owner(refreshToken) && !file.trashed ? Readable.from([file.data]) : null
  },

  async trashFile(refreshToken, fileId) {
    checkSignIn(refreshToken)
    const file = files.get(fileId)
    if (file?.owner === owner(refreshToken)) file.trashed = true
  },

  async untrashFile(refreshToken, fileId) {
    checkSignIn(refreshToken)
    const file = files.get(fileId)
    if (!file || file.purged || file.owner !== owner(refreshToken)) return false
    file.trashed = false
    return true
  },

  async getQuota(refreshToken) {
    checkSignIn(refreshToken)
    return { ...(fakeState.quotaOf.get(owner(refreshToken)) ?? fakeState.quota) }
  },

  async revoke(refreshToken) {
    fakeState.revoked.add(refreshToken).add(owner(refreshToken))
  },
}
