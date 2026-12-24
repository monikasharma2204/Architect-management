import { prisma } from '../../config/db.js'
import { env } from '../../config/env.js'
import { audit, logActivity } from '../../lib/activity.js'
import { isPrincipalAdmin } from '../../lib/adminGuard.js'
import { badRequest, conflict, forbidden, HttpError, notFound } from '../../lib/httpError.js'
import { getProjectAccess } from '../../lib/permissions.js'
import { open, randomToken, seal, sha256 } from '../../lib/secretBox.js'
import { storage, StorageAuthError } from '../../integrations/storage/index.js'
import { drawingContext } from './drawings.access.js'
import { P } from './drawings.policy.js'

/**
 * The Google accounts that hold a project's files (client rule, 24 Dec 2026: several per project).
 *
 * - One connection per project is the Primary: new uploads go there. The others stay connected so
 *   their files keep opening; a manager may also pick one of them for a single upload.
 * - Every stored file keeps the connection it was uploaded to (`storageConnectionId`) and is always
 *   opened through that account, whichever one is Primary now. Files are never moved between accounts.
 * - A connection that holds files cannot be disconnected, and reconnects only with its own account.
 * - Managed by the Principal Admin and by people they gave "projects.manage_storage".
 *
 * Connect: the Server makes a one-time `state` (only its hash is stored) and a PKCE verifier
 * (stored encrypted), and sends the person to Google, which always shows its account chooser. Google
 * redirects back to /storage/google/callback, which checks the state, exchanges the code, stores the
 * refresh token encrypted with STORAGE_TOKEN_KEY and creates the folders. Whoever signs in there is
 * the account that is connected. Tokens never reach the browser.
 */
const STATE_TTL_MS = 10 * 60 * 1000
const QUOTA_FRESH_MS = 30 * 60 * 1000
/** Storage use from which the card warns (share of the account's limit). */
export const QUOTA_WARNING = 0.85
export const QUOTA_CRITICAL = 0.95
const MODULE = 'drawings'
const MAX_CONNECTIONS = 10
/** Unverified files looked up in Google per "Check connection". */
const VERIFY_BATCH = 200

const PERMISSION = 'projects.manage_storage'
const RECONNECT_MESSAGE = 'This project’s Google Drive needs to be connected again by the Principal Admin.'

const notConfigured = () =>
  new HttpError(503, 'STORAGE_NOT_CONFIGURED', 'Google Drive is not set up on the Server yet. See the Google Drive setup guide.')
const notConnected = () =>
  new HttpError(409, 'STORAGE_NOT_CONNECTED', 'This project is not connected to Google Drive yet. Ask the Principal Admin to connect it.')
const reconnectNeeded = () => new HttpError(409, 'STORAGE_RECONNECT_NEEDED', RECONNECT_MESSAGE)

async function loadProject(projectId) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, deletedAt: null },
    select: { id: true, code: true, name: true, archivedAt: true },
  })
  if (!project) throw notFound('Project not found')
  return project
}

/** The Principal Admin, or someone they allowed on this project (who must also be able to see the project). */
export async function canManageStorage(req, projectId) {
  if (await isPrincipalAdmin(req)) return true
  const { permissions, isMember } = await getProjectAccess(req, projectId)
  return permissions.has(PERMISSION) && (isMember || permissions.has('projects.view_all'))
}

async function assertCanManage(req, projectId) {
  if (!(await canManageStorage(req, projectId))) throw forbidden('You cannot manage this project’s Google Drive. The Principal Admin can give you access.')
}

/** A connection of this project, or 404 (never reveals another project's connections). */
async function loadConnection(projectId, connectionId, db = prisma) {
  const connection = await db.projectStorageConnection.findFirst({ where: { id: connectionId, projectId } })
  if (!connection) throw notFound('That Google Drive is not connected to this project')
  return connection
}

const primaryOf = (projectId) => prisma.projectStorageConnection.findFirst({ where: { projectId, isPrimary: true } })

const holdsFile = { driveFileId: { not: null }, fileGoneAt: null }

/** Files (Trash included, it can be recovered) kept in a connection, plus uploads about to become files. */
async function countFiles(connectionId, db = prisma) {
  const [files, uploads] = await Promise.all([
    db.documentRevision.count({ where: { storageConnectionId: connectionId, ...holdsFile } }),
    db.uploadSession.count({ where: { storageConnectionId: connectionId, status: 'uploaded', expiresAt: { gt: new Date() } } }),
  ])
  return files + uploads
}

/** Older files whose account is not proven yet (see resolveFileConnection). */
const unverifiedWhere = (projectId) => ({ document: { projectId }, storageConnectionId: null, ...holdsFile })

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

const connectionSelect = {
  id: true,
  projectId: true,
  isPrimary: true,
  acceptsUploads: true,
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

const connectionView = (c, fileCount) => ({
  id: c.id,
  isPrimary: c.isPrimary,
  acceptsUploads: c.acceptsUploads,
  accountEmail: c.accountEmail,
  status: c.status,
  quota: c.status === 'connected' ? quotaView(c) : null,
  fileCount,
  foldersReady: Boolean(c.rootFolderId),
  connectedAt: c.connectedAt,
  connectedBy: c.connectedBy,
  lastCheckedAt: c.lastCheckedAt,
  lastError: c.lastError,
})

/** What the card and the upload screens need. Only managers see accounts and figures. */
async function statusView(projectId, canManage) {
  const connections = await prisma.projectStorageConnection.findMany({
    where: { projectId },
    select: connectionSelect,
    orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
  })
  const primary = connections.find((c) => c.isPrimary)
  const base = {
    configured: storage.isConfigured(),
    connected: primary?.status === 'connected',
    status: primary?.status ?? 'not_connected',
    canManage,
    // Everyone who uploads is told when space is running out; only managers see the figures.
    storageLevel: primary?.status === 'connected' ? (quotaView(primary)?.level ?? null) : null,
  }
  if (!canManage) return base
  const [files, uploads, unverifiedFiles] = await Promise.all([
    prisma.documentRevision.groupBy({ by: ['storageConnectionId'], where: { document: { projectId }, ...holdsFile }, _count: { _all: true } }),
    prisma.uploadSession.groupBy({ by: ['storageConnectionId'], where: { projectId, status: 'uploaded', expiresAt: { gt: new Date() } }, _count: { _all: true } }),
    prisma.documentRevision.count({ where: unverifiedWhere(projectId) }),
  ])
  const count = (id) => [...files, ...uploads].filter((row) => row.storageConnectionId === id).reduce((sum, row) => sum + row._count._all, 0)
  return { ...base, unverifiedFiles, connections: connections.map((c) => connectionView(c, count(c.id))) }
}

/**
 * Measures a Google account's storage and saves it on the connection. Best effort: a failure
 * leaves the last figures in place (a refused sign-in is recorded as needing a reconnect).
 */
export async function refreshQuota(connectionId, { maxAgeMs = 0 } = {}) {
  const connection = await prisma.projectStorageConnection.findUnique({ where: { id: connectionId } })
  if (!connection || connection.status !== 'connected' || !connection.encryptedToken) return null
  if (maxAgeMs && connection.quotaCheckedAt && Date.now() - connection.quotaCheckedAt.getTime() < maxAgeMs) return quotaView(connection)
  try {
    const { limit, usage } = await storage.getQuota(open(connection.encryptedToken))
    const saved = await prisma.projectStorageConnection.update({
      where: { id: connectionId },
      data: { quotaLimit: limit == null ? null : BigInt(limit), quotaUsage: BigInt(usage), quotaCheckedAt: new Date() },
    })
    return quotaView(saved)
  } catch (error) {
    if (error instanceof StorageAuthError) await markNeedsReconnect(connectionId, error.message)
    return quotaView(connection)
  }
}

/** Storage status. Managers see the accounts; people who use drawings only see connected yes/no. */
export async function getStatus(req, projectId) {
  await loadProject(projectId)
  const canManage = await canManageStorage(req, projectId)
  if (!canManage) {
    const ctx = await drawingContext(req, projectId)
    if (![P.view, P.documentsView, P.upload, P.documentsUpload].some((key) => ctx.permissions.has(key))) throw forbidden()
  }
  if (storage.isConfigured()) {
    const live = await prisma.projectStorageConnection.findMany({
      where: { projectId, status: 'connected', ...(canManage ? {} : { isPrimary: true }) },
      select: { id: true },
    })
    await Promise.all(live.map((c) => refreshQuota(c.id, { maxAgeMs: QUOTA_FRESH_MS })))
  }
  return statusView(projectId, canManage)
}

/** Starts the Google sign-in: a new account, or (with `connectionId`) the same account again. */
export async function startConnect(req, projectId, { returnTo, connectionId } = {}) {
  await assertCanManage(req, projectId)
  const project = await loadProject(projectId)
  if (project.archivedAt) throw badRequest('Restore the project before connecting Google Drive.')
  if (connectionId) await loadConnection(projectId, connectionId)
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
        connectionId: connectionId ?? null,
        encryptedVerifier: seal(codeVerifier),
        returnTo: returnTo === 'drawings' ? 'drawings' : null,
        expiresAt: new Date(Date.now() + STATE_TTL_MS),
      },
    }),
  ])
  return { authUrl: storage.authUrl({ state, codeChallenge }) }
}

/** Address in the Admin app to return to (the page the sign-in was started from), with the outcome. */
const returnAddress = (projectId, returnTo, outcome, reason) => {
  const page = !projectId ? '/projects' : returnTo === 'drawings' ? '/drawings' : `/projects/${projectId}`
  const url = new URL(`${env.adminAppUrl}${page}`)
  url.searchParams.set('storage', outcome)
  if (reason) url.searchParams.set('reason', reason)
  return url.toString()
}

/**
 * Google's redirect back. Public route: the browser arrives without our access token, so the
 * one-time state (bound to the person who started it, valid 10 minutes) is the proof.
 * Always answers with a redirect to the Admin app, never with token details.
 */
export async function handleCallback({ state, code, error }, ipAddress) {
  if (!state) return returnAddress(null, null, 'error', 'INVALID_STATE')
  const stateHash = sha256(state)
  // Claim the state exactly once, even if the callback is opened twice at the same moment.
  const claimed = await prisma.oAuthState.updateMany({
    where: { stateHash, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  })
  const record = await prisma.oAuthState.findUnique({ where: { stateHash } })
  const backTo = (id, outcome, reason) => returnAddress(id, record?.returnTo, outcome, reason)
  if (!claimed.count || !record) return backTo(record?.projectId ?? null, 'error', 'INVALID_STATE')
  const { projectId, userId } = record

  if (error || !code) return backTo(projectId, 'error', error === 'access_denied' ? 'CANCELLED' : 'GOOGLE_ERROR')

  // The person must still be active and allowed to manage storage, and the project still open.
  const actor = await prisma.user.findFirst({ where: { id: userId, status: 'active', deletedAt: null }, select: { id: true } })
  if (!actor || !(await canManageStorage({ user: actor }, projectId))) return backTo(projectId, 'error', 'FORBIDDEN')
  const project = await prisma.project.findFirst({ where: { id: projectId, deletedAt: null }, select: { id: true, archivedAt: true } })
  if (!project || project.archivedAt) return backTo(projectId, 'error', 'PROJECT_CLOSED')

  let identity
  try {
    identity = await storage.exchangeCode({ code, codeVerifier: open(record.encryptedVerifier) })
  } catch {
    return backTo(projectId, 'error', 'GOOGLE_ERROR')
  }
  const reject = async (reason) => {
    await forgetSignIn(identity.accountSubject, identity.refreshToken)
    return backTo(projectId, 'error', reason)
  }
  if (!identity.scopes.includes('drive.file')) return reject('SCOPE_MISSING')

  const saved = await prisma.$transaction(async (tx) => {
    await lockProjectStorage(tx, projectId)
    const all = await tx.projectStorageConnection.findMany({ where: { projectId } })
    const existing = all.find((c) => c.accountSubject === identity.accountSubject)
    // Reconnecting is only ever with the account that holds that connection's files.
    if (record.connectionId && existing?.id !== record.connectionId) return { refused: 'ACCOUNT_MISMATCH' }
    if (!existing && all.length >= MAX_CONNECTIONS) return { refused: 'TOO_MANY' }

    const primary = all.find((c) => c.isPrimary)
    // The first account becomes Primary. Later ones wait to be chosen, unless the Primary was disconnected.
    const becomesPrimary = !primary || (primary.status === 'disconnected' && primary.id !== existing?.id)
    if (becomesPrimary && primary) await tx.projectStorageConnection.update({ where: { id: primary.id }, data: { isPrimary: false } })
    const signIn = {
      accountEmail: identity.accountEmail,
      encryptedToken: seal(identity.refreshToken),
      scopes: identity.scopes,
      status: 'connected',
      connectedById: userId,
      lastError: null,
      ...(becomesPrimary ? { isPrimary: true, acceptsUploads: true } : {}),
    }
    const connection = existing
      ? await tx.projectStorageConnection.update({ where: { id: existing.id }, data: { ...signIn, connectedAt: new Date() } })
      : await tx.projectStorageConnection.create({ data: { projectId, accountSubject: identity.accountSubject, ...signIn } })
    await logActivity(
      {
        actorId: userId,
        projectId,
        moduleKey: MODULE,
        action: existing ? 'storage.reconnected' : 'storage.connected',
        entityType: 'project_storage',
        entityId: connection.id,
        summary: `Google Drive ${existing ? 'reconnected' : 'connected'} (${identity.accountEmail})`,
        ipAddress,
      },
      tx,
    )
    return { connection, already: !record.connectionId && existing?.status === 'connected' }
  })
  if (saved.refused) return reject(saved.refused)

  try {
    await ensureFolders(saved.connection.id)
  } catch {
    return backTo(projectId, 'error', 'FOLDERS_FAILED')
  }
  await refreshQuota(saved.connection.id)
  return backTo(projectId, 'connected', saved.already ? 'ALREADY_CONNECTED' : saved.connection.isPrimary ? undefined : 'ADDED')
}

/** Changes to a project's list of accounts happen one at a time. */
const lockProjectStorage = (tx, projectId) => tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`storage-list:${projectId}`}))`

function safeOpen(sealed) {
  try {
    return open(sealed)
  } catch {
    return null
  }
}

/**
 * Tells Google to forget a sign-in we no longer keep. Google withdraws the app's access for the whole
 * account, not just this token, so it is skipped while any project still uses that account.
 */
async function forgetSignIn(accountSubject, token) {
  if (!token) return
  const inUse = await prisma.projectStorageConnection.count({ where: { accountSubject, encryptedToken: { not: '' } } })
  if (!inUse) await storage.revoke(token)
}

/** Marks a connection as needing a reconnect after Google refused the stored sign-in. */
export async function markNeedsReconnect(connectionId, message) {
  await prisma.projectStorageConnection.updateMany({
    where: { id: connectionId, status: 'connected' },
    data: { status: 'needs_reconnect', lastError: message, lastCheckedAt: new Date() },
  })
}

function usable(connection) {
  if (!connection || connection.status === 'disconnected' || !connection.encryptedToken) throw notConnected()
  if (connection.status === 'needs_reconnect') throw reconnectNeeded()
  return { connection, token: open(connection.encryptedToken) }
}

/** The account new files go to: the Primary, or the one a manager picked for this upload. */
export async function uploadConnection(req, projectId, connectionId) {
  const primary = await primaryOf(projectId)
  if (!connectionId || connectionId === primary?.id) return usable(primary)
  await assertCanManage(req, projectId)
  const chosen = usable(await loadConnection(projectId, connectionId))
  if (!chosen.connection.acceptsUploads) throw badRequest('New uploads are turned off for that Google Drive. Choose another one.')
  return chosen
}

/** Sign-in for one connection, or a clear error. */
export const connectionToken = async (connectionId) => usable(await prisma.projectStorageConnection.findUnique({ where: { id: connectionId } }))

/**
 * The connection holding a revision's file. Normally recorded at upload. For older files whose account
 * could not be proven, every connected account is asked, and the answer is saved; it is never guessed.
 */
export async function resolveFileConnection({ id, driveFileId, storageConnectionId }, projectId) {
  if (storageConnectionId) return connectionToken(storageConnectionId)
  const candidates = await prisma.projectStorageConnection.findMany({
    where: { projectId, status: { not: 'disconnected' } },
    orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
  })
  if (!candidates.length) throw notConnected()
  let blocked = null
  for (const connection of candidates) {
    try {
      const { token } = usable(connection)
      if (!(await storage.hasFile(token, driveFileId))) continue
      await prisma.documentRevision.updateMany({ where: { id, storageConnectionId: null }, data: { storageConnectionId: connection.id } })
      return { connection, token }
    } catch (error) {
      if (error instanceof StorageAuthError) await markNeedsReconnect(connection.id, error.message)
      blocked = error instanceof StorageAuthError ? reconnectNeeded() : error
    }
  }
  if (blocked) throw blocked
  throw new HttpError(409, 'FILE_ACCOUNT_UNKNOWN', 'This file is not in any Google Drive connected to this project. The account it was uploaded to needs to be connected.')
}

/** Opens many revisions' connections once each: Map of revision id -> token. */
export async function tokensForRevisions(revisions, projectId) {
  const byConnection = new Map()
  const tokens = new Map()
  for (const revision of revisions) {
    const known = revision.storageConnectionId && byConnection.get(revision.storageConnectionId)
    const { connection, token } = known || (await resolveFileConnection(revision, projectId))
    byConnection.set(connection.id, { connection, token })
    tokens.set(revision.id, { token, connectionId: connection.id })
  }
  return tokens
}

const folderName = (project) => `${project.code} – ${project.name}`

/**
 * Creates the project's folders in one connected account where missing: <code – name>/Drawings/<discipline>, Documents,
 * Transmittals. With `verify`, also recreates sub-folders deleted in Drive. Safe to run again (and at the same time: a per-connection lock serialises it).
 */
export async function ensureFolders(connectionId, { verify = false } = {}) {
  const { connection: owner, token } = await connectionToken(connectionId)
  const { projectId } = owner
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`storage:${connectionId}`}))`
      const connection = await tx.projectStorageConnection.findUnique({ where: { id: connectionId } })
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
          where: { id: connectionId },
          data: { rootFolderId: root, folderIds: folders, lastCheckedAt: new Date(), lastError: null },
        })
        return { rootFolderId: root, folderIds: folders }
      } catch (error) {
        if (error instanceof StorageAuthError) {
          await markNeedsReconnect(connectionId, error.message)
          throw new HttpError(409, 'STORAGE_RECONNECT_NEEDED', error.message)
        }
        throw new HttpError(502, 'STORAGE_UNAVAILABLE', error.message)
      }
    },
    { timeout: 60_000, maxWait: 30_000 },
  )
}

/** Links older files to the account that really holds them, by asking Google. Returns how many were found. */
async function verifyFiles(projectId, connection, token) {
  const rows = await prisma.documentRevision.findMany({ where: unverifiedWhere(projectId), select: { id: true, driveFileId: true }, take: VERIFY_BATCH, orderBy: { uploadedAt: 'asc' } })
  const found = []
  for (const row of rows) if (await storage.hasFile(token, row.driveFileId)) found.push(row.id)
  if (found.length) {
    await prisma.documentRevision.updateMany({ where: { id: { in: found }, storageConnectionId: null }, data: { storageConnectionId: connection.id } })
  }
  return found.length
}

/** "Check connection": confirms the sign-in works, the folders exist (recreating missing ones) and the space left. */
export async function checkConnection(req, projectId, connectionId) {
  await assertCanManage(req, projectId)
  await loadProject(projectId)
  const before = await loadConnection(projectId, connectionId)
  if (before.status === 'disconnected') throw notConnected()
  let filesVerified = 0
  if (before.status === 'connected') {
    try {
      await ensureFolders(connectionId, { verify: true })
      await refreshQuota(connectionId)
      filesVerified = await verifyFiles(projectId, before, open(before.encryptedToken))
    } catch (error) {
      if (error instanceof StorageAuthError) await markNeedsReconnect(connectionId, error.message)
      else if (error.code !== 'STORAGE_RECONNECT_NEEDED') {
        await prisma.projectStorageConnection.update({ where: { id: connectionId }, data: { lastError: error.message, lastCheckedAt: new Date() } })
      }
    }
  }
  const after = await loadConnection(projectId, connectionId)
  if (after.status !== before.status || filesVerified) {
    await audit(req, {
      projectId,
      moduleKey: MODULE,
      action: 'storage.checked',
      entityType: 'project_storage',
      entityId: connectionId,
      summary: `Google Drive check (${after.accountEmail}): ${after.status.replace('_', ' ')}${filesVerified ? `, ${filesVerified} older file(s) matched to this account` : ''}`,
    })
  }
  return statusView(projectId, true)
}

/** Makes a connected account the Primary. Only later uploads are affected; stored files stay where they are. */
export async function setPrimary(req, projectId, connectionId) {
  await assertCanManage(req, projectId)
  const project = await loadProject(projectId)
  if (project.archivedAt) throw badRequest('Restore the project before changing its Google Drive.')
  await prisma.$transaction(async (tx) => {
    await lockProjectStorage(tx, projectId)
    const connection = await loadConnection(projectId, connectionId, tx)
    if (connection.isPrimary) return
    if (connection.status !== 'connected') throw conflict('Reconnect this Google Drive before making it the Primary.')
    await tx.projectStorageConnection.updateMany({ where: { projectId, isPrimary: true }, data: { isPrimary: false } })
    await tx.projectStorageConnection.update({ where: { id: connectionId }, data: { isPrimary: true, acceptsUploads: true } })
    await audit(
      req,
      { projectId, moduleKey: MODULE, action: 'storage.primary_changed', entityType: 'project_storage', entityId: connectionId, summary: `Primary Google Drive changed to ${connection.accountEmail}` },
      tx,
    )
  })
  return statusView(projectId, true)
}

/** Turns new uploads on or off for an account that is not the Primary. Its files keep opening either way. */
export async function setAcceptsUploads(req, projectId, connectionId, acceptsUploads) {
  await assertCanManage(req, projectId)
  await loadProject(projectId)
  await prisma.$transaction(async (tx) => {
    await lockProjectStorage(tx, projectId)
    const connection = await loadConnection(projectId, connectionId, tx)
    if (connection.isPrimary && !acceptsUploads) throw conflict('New uploads go to the Primary Google Drive. Make another account the Primary first.')
    if (connection.acceptsUploads === acceptsUploads) return
    await tx.projectStorageConnection.update({ where: { id: connectionId }, data: { acceptsUploads } })
    await audit(
      req,
      {
        projectId,
        moduleKey: MODULE,
        action: 'storage.uploads_changed',
        entityType: 'project_storage',
        entityId: connectionId,
        summary: `New uploads turned ${acceptsUploads ? 'on' : 'off'} for ${connection.accountEmail}`,
      },
      tx,
    )
  })
  return statusView(projectId, true)
}

/**
 * Disconnects an account that holds none of the project's files. Nothing is deleted in Google Drive,
 * and the connection's record stays for the history.
 */
export async function disconnect(req, projectId, connectionId, { confirmCode }) {
  await assertCanManage(req, projectId)
  const project = await loadProject(projectId)
  if (confirmCode.trim().toUpperCase() !== project.code.toUpperCase()) throw badRequest('Type the project code exactly to confirm.')

  const connection = await prisma.$transaction(async (tx) => {
    await lockProjectStorage(tx, projectId)
    // Also waits for uploads that are being recorded against this connection.
    await tx.$queryRaw`SELECT id FROM project_storage_connections WHERE id = ${connectionId}::uuid AND "projectId" = ${projectId}::uuid FOR UPDATE`
    const row = await loadConnection(projectId, connectionId, tx)
    if (row.status === 'disconnected') throw notConnected()
    if (row.isPrimary) {
      const others = await tx.projectStorageConnection.count({ where: { projectId, id: { not: connectionId }, status: { not: 'disconnected' } } })
      if (others) throw conflict('This is the Primary Google Drive. Make another account the Primary first.')
    }
    // Stop unfinished uploads first, then count: one that just finished is then seen as a file.
    await tx.uploadSession.updateMany({ where: { storageConnectionId: connectionId, status: 'open' }, data: { status: 'cancelled', error: 'Google Drive was disconnected' } })
    const files = await countFiles(connectionId, tx)
    if (files) {
      throw new HttpError(409, 'STORAGE_IN_USE', `${files} file${files === 1 ? ' is' : 's are'} kept in this Google Drive and would stop opening, so it cannot be disconnected. You can turn off new uploads instead.`, { files })
    }
    const unverified = await tx.documentRevision.count({ where: unverifiedWhere(projectId) })
    if (unverified) {
      throw new HttpError(409, 'STORAGE_UNVERIFIED_FILES', `${unverified} older file${unverified === 1 ? ' has' : 's have'} not been matched to a Google account yet. Use Check connection on each account first.`, { files: unverified })
    }
    await tx.projectStorageConnection.update({ where: { id: connectionId }, data: { status: 'disconnected', encryptedToken: '', lastError: null, lastCheckedAt: new Date() } })
    await audit(
      req,
      { projectId, moduleKey: MODULE, action: 'storage.disconnected', entityType: 'project_storage', entityId: connectionId, summary: `Google Drive disconnected (${row.accountEmail})` },
      tx,
    )
    return row
  })
  await forgetSignIn(connection.accountSubject, safeOpen(connection.encryptedToken))
  return statusView(projectId, true)
}
