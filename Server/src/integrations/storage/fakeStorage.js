import { randomUUID } from 'node:crypto'
import { createHash } from 'node:crypto'
import { Readable } from 'node:stream'
import { StorageAuthError, StorageSessionExpiredError } from './errors.js'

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
 * chunk store only that many bytes (a connection dropped mid-chunk).
 */
export const fakeState = { folders, sessions, files, revoked: new Set(), log: [], keepOnly: null, quota: { limit: 15 * 1024 ** 3, usage: 0 } }

export const fakeStorage = {
  name: 'google_drive',
  isConfigured: () => true,
  createVerifier: async () => ({ codeVerifier: `verifier-${randomUUID()}`, codeChallenge: 'challenge' }),
  authUrl: ({ state }) => `https://accounts.example.test/o/oauth2/auth?state=${encodeURIComponent(state)}`,

  async exchangeCode({ code }) {
    const [, subject, email] = String(code).split(':')
    if (!subject || !email) throw new StorageAuthError('Google did not return a usable sign-in. Please try again.')
    return { refreshToken: `refresh-${subject}-${randomUUID()}`, accountEmail: email, accountSubject: subject, scopes: 'drive.file openid email' }
  },

  async createFolder(refreshToken, { name, parentId }) {
    if (fakeState.revoked.has(refreshToken)) throw new StorageAuthError()
    const id = `folder-${randomUUID()}`
    folders.set(id, { name, parentId: parentId ?? null, trashed: false })
    fakeState.log.push({ op: 'createFolder', name })
    return id
  },

  async folderExists(refreshToken, folderId) {
    if (fakeState.revoked.has(refreshToken)) throw new StorageAuthError()
    const folder = folders.get(folderId)
    return Boolean(folder && !folder.trashed)
  },

  async startResumable(refreshToken, { name, parentId, mimeType, size }) {
    if (fakeState.revoked.has(refreshToken)) throw new StorageAuthError()
    const uri = `https://upload.example.test/session/${randomUUID()}`
    sessions.set(uri, { name, parentId, mimeType, total: size, parts: [], received: 0 })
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
    files.set(id, { name: session.name, parentId: session.parentId, mimeType: session.mimeType, data, trashed: false })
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
    if (fakeState.revoked.has(refreshToken)) throw new StorageAuthError()
    const file = files.get(fileId)
    return file && !file.trashed ? Readable.from([file.data]) : null
  },

  async trashFile(refreshToken, fileId) {
    if (fakeState.revoked.has(refreshToken)) throw new StorageAuthError()
    const file = files.get(fileId)
    if (file) file.trashed = true
  },

  async untrashFile(refreshToken, fileId) {
    if (fakeState.revoked.has(refreshToken)) throw new StorageAuthError()
    const file = files.get(fileId)
    if (!file || file.purged) return false
    file.trashed = false
    return true
  },

  async getQuota(refreshToken) {
    if (fakeState.revoked.has(refreshToken)) throw new StorageAuthError()
    return { ...fakeState.quota }
  },

  async revoke(refreshToken) {
    fakeState.revoked.add(refreshToken)
  },
}
