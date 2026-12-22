import { prisma } from '../../config/db.js'
import { env } from '../../config/env.js'
import { PRINCIPAL_ADMIN } from '../../config/systemRoles.js'
import { audit, logActivity } from '../../lib/activity.js'
import { isPrincipalAdmin } from '../../lib/adminGuard.js'
import { badRequest, forbidden, HttpError, notFound } from '../../lib/httpError.js'
import { open, randomToken, seal, sha256 } from '../../lib/secretBox.js'
import { storage, StorageAuthError } from '../../integrations/storage/index.js'
import { drawingContext } from './drawings.access.js'
import { P } from './drawings.policy.js'

/**
 * One Google account per project, connected by the Principal Admin (client rule, 17 Dec 2026).
 *
 * Connect: the Server makes a one-time `state` (only its hash is stored) and a PKCE verifier
 * (stored encrypted), and sends the Principal Admin to Google. Google redirects back to
 * /storage/google/callback, which checks the state, exchanges the code, stores the refresh token
 * encrypted with STORAGE_TOKEN_KEY and creates the project's folders. Tokens never reach the browser.
 */
const STATE_TTL_MS = 10 * 60 * 1000
const QUOTA_FRESH_MS = 30 * 60 * 1000
/** Storage use from which the card warns (share of the account's limit). */
export const QUOTA_WARNING = 0.85
export const QUOTA_CRITICAL = 0.95
const MODULE = 'drawings'

const notConfigured = () =>
  new HttpError(503, 'STORAGE_NOT_CONFIGURED', 'Google Drive is not set up on the Server yet. See the Google Drive setup guide.')

async function loadProject(projectId) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, deletedAt: null },
    select: { id: true, code: true, name: true, archivedAt: true },
  })
  if (!project) throw notFound('Project not found')
  return project
}

async function assertPrincipalAdmin(req) {
  if (!(await isPrincipalAdmin(req))) throw forbidden('Only the Principal Admin can manage a project’s Google Drive.')
}

/** Whether any file of this project is already stored in its Drive (then the account cannot change). */
async function projectHasFiles(projectId, tx = prisma) {
  const [revision, upload] = await Promise.all([
    tx.documentRevision.findFirst({ where: { document: { projectId }, driveFileId: { not: null } }, select: { id: true } }),
    tx.uploadSession.findFirst({ where: { projectId, driveFileId: { not: null } }, select: { id: true } }),
  ])
  return Boolean(revision || upload)
}

/** Storage use of the project's Google account, with a warning level. Null until first measured. */
export function quotaView(connection) {
  if (!connection?.quotaCheckedAt || connection.quotaUsage == null) return null
  const usage = Number(connection.quotaUsage)
  const limit = connection.quotaLimit == null ? null : Number(connection.quotaLimit)
  const share = limit ? usage / limit : 0
  const level = !limit ? 'ok' : usage >= limit ? 'full' : share >= QUOTA_CRITICAL ? 'critical' : share >= QUOTA_WARNING ? 'warning' : 'ok'
  return {
    usageBytes: usage,
    limitBytes: limit,
    availableBytes: limit == null ? null : Math.max(0, limit - usage),
    usedPct: limit ? Math.min(100, Math.round(share * 1000) / 10) : null,
    level,
    checkedAt: connection.quotaCheckedAt,
  }
}

const publicView = (connection, { full, canManage }) => {
  const quota = connection?.status === 'connected' ? quotaView(connection) : null
  const base = {
    configured: storage.isConfigured(),
    connected: connection?.status === 'connected',
    status: connection?.status ?? 'not_connected',
    canManage,
    // Everyone who uploads is told when space is running out; only the Principal Admin sees the figures.
    storageLevel: quota?.level ?? null,
  }
  if (!full || !connection) return base
  return {
    ...base,
    quota,
    accountEmail: connection.accountEmail,
    connectedAt: connection.connectedAt,
    connectedBy: connection.connectedBy,
    lastCheckedAt: connection.lastCheckedAt,
    lastError: connection.lastError,
    foldersReady: Boolean(connection.rootFolderId),
  }
}

const connectionSelect = {
  projectId: true,
  accountEmail: true,
  status: true,
  connectedAt: true,
  lastCheckedAt: true,
  lastError: true,
  rootFolderId: true,
  quotaLimit: true,
  quotaUsage: true,
  quotaCheckedAt: true,
  connectedBy: { select: { id: true, name: true } },
}

/**
 * Measures the Google account's storage and saves it on the connection. Best effort: a failure
 * leaves the last figures in place (a refused sign-in is recorded as needing a reconnect).
 */
export async function refreshQuota(projectId, { maxAgeMs = 0 } = {}) {
  const connection = await prisma.projectStorageConnection.findUnique({ where: { projectId } })
  if (!connection || connection.status !== 'connected' || !connection.encryptedToken) return null
  if (maxAgeMs && connection.quotaCheckedAt && Date.now() - connection.quotaCheckedAt.getTime() < maxAgeMs) return quotaView(connection)
  try {
    const { limit, usage } = await storage.getQuota(open(connection.encryptedToken))
    const saved = await prisma.projectStorageConnection.update({
      where: { projectId },
      data: { quotaLimit: limit == null ? null : BigInt(limit), quotaUsage: BigInt(usage), quotaCheckedAt: new Date() },
    })
    return quotaView(saved)
  } catch (error) {
    if (error instanceof StorageAuthError) await markNeedsReconnect(projectId, error.message)
    return quotaView(connection)
  }
}

/** Storage card data. The Principal Admin sees the account; people who use drawings only see connected yes/no. */
export async function getStatus(req, projectId) {
  await loadProject(projectId)
  const principal = await isPrincipalAdmin(req)
  if (!principal) {
    const ctx = await drawingContext(req, projectId)
    if (![P.view, P.documentsView, P.upload, P.documentsUpload].some((key) => ctx.permissions.has(key))) throw forbidden()
  }
  if (storage.isConfigured()) await refreshQuota(projectId, { maxAgeMs: QUOTA_FRESH_MS })
  const connection = await prisma.projectStorageConnection.findUnique({ where: { projectId }, select: connectionSelect })
  return publicView(connection, { full: principal, canManage: principal })
}

/** Starts the Google sign-in. Returns the address of Google's consent screen. */
export async function startConnect(req, projectId) {
  await assertPrincipalAdmin(req)
  const project = await loadProject(projectId)
  if (project.archivedAt) throw badRequest('Restore the project before connecting Google Drive.')
  if (!storage.isConfigured()) throw notConfigured()

  const state = randomToken()
  const { codeVerifier, codeChallenge } = await storage.createVerifier()
  await prisma.$transaction([
    prisma.oAuthState.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
    prisma.oAuthState.create({
      data: {
        stateHash: sha256(state),
        projectId,
        userId: req.user.id,
        encryptedVerifier: seal(codeVerifier),
        expiresAt: new Date(Date.now() + STATE_TTL_MS),
      },
    }),
  ])
  return { authUrl: storage.authUrl({ state, codeChallenge }) }
}

/** Address of the project page in the Admin app, with the outcome for the Storage card. */
const backTo = (projectId, outcome, reason) => {
  const url = new URL(projectId ? `${env.adminAppUrl}/projects/${projectId}` : `${env.adminAppUrl}/projects`)
  url.searchParams.set('storage', outcome)
  if (reason) url.searchParams.set('reason', reason)
  return url.toString()
}

/**
 * Google's redirect back. Public route: the browser arrives without our access token, so the
 * one-time state (bound to the Principal Admin who started it, valid 10 minutes) is the proof.
 * Always answers with a redirect to the Admin app, never with token details.
 */
export async function handleCallback({ state, code, error }, ipAddress) {
  if (!state) return backTo(null, 'error', 'INVALID_STATE')
  const stateHash = sha256(state)
  // Claim the state exactly once, even if the callback is opened twice at the same moment.
  const claimed = await prisma.oAuthState.updateMany({
    where: { stateHash, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  })
  const record = await prisma.oAuthState.findUnique({ where: { stateHash } })
  if (!claimed.count || !record) return backTo(record?.projectId ?? null, 'error', 'INVALID_STATE')
  const { projectId, userId } = record

  if (error || !code) return backTo(projectId, 'error', error === 'access_denied' ? 'CANCELLED' : 'GOOGLE_ERROR')

  // The person must still be an active Principal Admin, and the project still open.
  const actor = await prisma.user.findFirst({
    where: { id: userId, status: 'active', deletedAt: null, roles: { some: { role: { key: PRINCIPAL_ADMIN } } } },
    select: { id: true },
  })
  if (!actor) return backTo(projectId, 'error', 'FORBIDDEN')
  const project = await prisma.project.findFirst({ where: { id: projectId, deletedAt: null }, select: { id: true, code: true, name: true, archivedAt: true } })
  if (!project || project.archivedAt) return backTo(projectId, 'error', 'PROJECT_CLOSED')

  let identity
  try {
    identity = await storage.exchangeCode({ code, codeVerifier: open(record.encryptedVerifier) })
  } catch {
    return backTo(projectId, 'error', 'GOOGLE_ERROR')
  }
  if (!identity.scopes.includes('drive.file')) {
    await storage.revoke(identity.refreshToken)
    return backTo(projectId, 'error', 'SCOPE_MISSING')
  }

  const existing = await prisma.projectStorageConnection.findUnique({ where: { projectId } })
  const sameAccount = existing?.accountSubject === identity.accountSubject
  if (existing && !sameAccount && (await projectHasFiles(projectId))) {
    // Files already live in the first account; switching would orphan them.
    await storage.revoke(identity.refreshToken)
    return backTo(projectId, 'error', 'ACCOUNT_MISMATCH')
  }

  const keepFolders = existing && sameAccount
  await prisma.projectStorageConnection.upsert({
    where: { projectId },
    create: {
      projectId,
      accountEmail: identity.accountEmail,
      accountSubject: identity.accountSubject,
      encryptedToken: seal(identity.refreshToken),
      scopes: identity.scopes,
      status: 'connected',
      connectedById: userId,
    },
    update: {
      accountEmail: identity.accountEmail,
      accountSubject: identity.accountSubject,
      encryptedToken: seal(identity.refreshToken),
      scopes: identity.scopes,
      status: 'connected',
      lastError: null,
      connectedById: userId,
      connectedAt: new Date(),
      ...(keepFolders ? {} : { rootFolderId: null, folderIds: null }),
    },
  })
  if (existing?.encryptedToken && !sameAccount) await storage.revoke(safeOpen(existing.encryptedToken))

  await logActivity({
    actorId: userId,
    projectId,
    moduleKey: MODULE,
    action: existing ? 'storage.reconnected' : 'storage.connected',
    entityType: 'project_storage',
    entityId: projectId,
    summary: `Google Drive ${existing ? 'reconnected' : 'connected'} (${identity.accountEmail})`,
    ipAddress,
  })

  try {
    await ensureFolders(projectId)
  } catch {
    return backTo(projectId, 'error', 'FOLDERS_FAILED')
  }
  await refreshQuota(projectId)
  return backTo(projectId, 'connected')
}

function safeOpen(sealed) {
  try {
    return open(sealed)
  } catch {
    return null
  }
}

/** Marks the connection as needing a reconnect after Google refused the stored sign-in. */
async function markNeedsReconnect(projectId, message) {
  await prisma.projectStorageConnection.update({
    where: { projectId },
    data: { status: 'needs_reconnect', lastError: message, lastCheckedAt: new Date() },
  })
}

/** Refresh token of a connected project, or a clear error. */
export async function connectedToken(projectId) {
  const connection = await prisma.projectStorageConnection.findUnique({ where: { projectId } })
  if (!connection || connection.status === 'disconnected' || !connection.encryptedToken) {
    throw new HttpError(409, 'STORAGE_NOT_CONNECTED', 'This project is not connected to Google Drive yet. Ask the Principal Admin to connect it.')
  }
  if (connection.status === 'needs_reconnect') {
    throw new HttpError(409, 'STORAGE_RECONNECT_NEEDED', 'This project’s Google Drive needs to be connected again by the Principal Admin.')
  }
  return { connection, token: open(connection.encryptedToken) }
}

const folderName = (project) => `${project.code} – ${project.name}`

/**
 * Creates the project's folders where missing: <code – name>/Drawings/<discipline>, Documents,
 * Transmittals. With `verify`, also recreates sub-folders deleted in Drive. Safe to run again (and at the same time: a per-project lock serialises it).
 */
export async function ensureFolders(projectId, { verify = false } = {}) {
  const { token } = await connectedToken(projectId)
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`storage:${projectId}`}))`
      const connection = await tx.projectStorageConnection.findUnique({ where: { projectId } })
      const project = await tx.project.findUnique({ where: { id: projectId }, select: { code: true, name: true } })
      const disciplines = await tx.discipline.findMany({ where: { isActive: true }, orderBy: { sortOrder: 'asc' }, select: { key: true, name: true } })
      const folders = { disciplines: {}, ...(connection.folderIds ?? {}) }
      folders.disciplines = { ...(folders.disciplines ?? {}) }

      try {
        let root = connection.rootFolderId
        if (root && !(await storage.folderExists(token, root))) root = null
        if (!root) {
          root = await storage.createFolder(token, { name: folderName(project) })
          Object.assign(folders, { drawings: null, documents: null, transmittals: null, disciplines: {} })
        }
        if (verify) {
          // A folder someone deleted in Drive is created again (files inside the Trash stay recoverable there).
          const gone = async (id) => id && !(await storage.folderExists(token, id))
          for (const key of ['drawings', 'documents', 'transmittals']) if (await gone(folders[key])) folders[key] = null
          if (!folders.drawings) folders.disciplines = {}
          for (const [key, id] of Object.entries(folders.disciplines)) if (await gone(id)) delete folders.disciplines[key]
        }
        folders.drawings ??= await storage.createFolder(token, { name: 'Drawings', parentId: root })
        folders.documents ??= await storage.createFolder(token, { name: 'Documents', parentId: root })
        folders.transmittals ??= await storage.createFolder(token, { name: 'Transmittals', parentId: root })
        for (const discipline of disciplines) {
          folders.disciplines[discipline.key] ??= await storage.createFolder(token, { name: discipline.name, parentId: folders.drawings })
        }
        await tx.projectStorageConnection.update({
          where: { projectId },
          data: { rootFolderId: root, folderIds: folders, lastCheckedAt: new Date(), lastError: null },
        })
        return { rootFolderId: root, folderIds: folders }
      } catch (error) {
        if (error instanceof StorageAuthError) {
          await markNeedsReconnect(projectId, error.message)
          throw new HttpError(409, 'STORAGE_RECONNECT_NEEDED', error.message)
        }
        throw new HttpError(502, 'STORAGE_UNAVAILABLE', error.message)
      }
    },
    { timeout: 60_000, maxWait: 30_000 },
  )
}

/** "Check connection": confirms the sign-in still works and the folders exist (recreating missing ones). */
export async function checkConnection(req, projectId) {
  await assertPrincipalAdmin(req)
  await loadProject(projectId)
  const before = await prisma.projectStorageConnection.findUnique({ where: { projectId }, select: { status: true } })
  if (!before || before.status === 'disconnected') throw new HttpError(409, 'STORAGE_NOT_CONNECTED', 'This project is not connected to Google Drive.')
  if (before.status === 'connected') {
    try {
      await ensureFolders(projectId, { verify: true })
      await refreshQuota(projectId)
    } catch (error) {
      if (error.code !== 'STORAGE_RECONNECT_NEEDED') {
        await prisma.projectStorageConnection.update({ where: { projectId }, data: { lastError: error.message, lastCheckedAt: new Date() } })
      }
    }
  }
  const connection = await prisma.projectStorageConnection.findUnique({ where: { projectId }, select: connectionSelect })
  if (connection.status !== before.status) {
    await audit(req, {
      projectId,
      moduleKey: MODULE,
      action: 'storage.checked',
      entityType: 'project_storage',
      entityId: projectId,
      summary: `Google Drive check: ${connection.status.replace('_', ' ')}`,
    })
  }
  return publicView(connection, { full: true, canManage: true })
}

/** Disconnects. Files stay in that Google account; reconnecting must use the same account while files exist. */
export async function disconnect(req, projectId, { confirmCode }) {
  await assertPrincipalAdmin(req)
  const project = await loadProject(projectId)
  if (confirmCode.trim().toUpperCase() !== project.code.toUpperCase()) throw badRequest('Type the project code exactly to confirm.')
  const connection = await prisma.projectStorageConnection.findUnique({ where: { projectId } })
  if (!connection || connection.status === 'disconnected') throw new HttpError(409, 'STORAGE_NOT_CONNECTED', 'This project is not connected to Google Drive.')

  const token = safeOpen(connection.encryptedToken)
  await prisma.$transaction(async (tx) => {
    await tx.projectStorageConnection.update({
      where: { projectId },
      data: { status: 'disconnected', encryptedToken: '', lastError: null, lastCheckedAt: new Date() },
    })
    await tx.uploadSession.updateMany({ where: { projectId, status: 'open' }, data: { status: 'cancelled', error: 'Google Drive was disconnected' } })
    await audit(
      req,
      {
        projectId,
        moduleKey: MODULE,
        action: 'storage.disconnected',
        entityType: 'project_storage',
        entityId: projectId,
        summary: `Google Drive disconnected (${connection.accountEmail})`,
      },
      tx,
    )
  })
  if (token) await storage.revoke(token)
  const fresh = await prisma.projectStorageConnection.findUnique({ where: { projectId }, select: connectionSelect })
  return publicView(fresh, { full: true, canManage: true })
}
