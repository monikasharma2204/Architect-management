import { pipeline } from 'node:stream/promises'
import { prisma } from '../../config/db.js'
import { FILE_TYPES } from '../../config/drawings.js'
import { logActivity } from '../../lib/activity.js'
import { forbidden, notFound } from '../../lib/httpError.js'
import { randomToken, sha256 } from '../../lib/secretBox.js'
import { storage, StorageAuthError } from '../../integrations/storage/index.js'
import { drawingContext } from './drawings.access.js'
import { canOpenFile, canSeeDocument } from './drawings.policy.js'
import { markNeedsReconnect, resolveFileConnection } from './storage.service.js'

/**
 * Opening files. Drive links are never given out. The browser asks for a ticket (signed-in API
 * call, full permission check) and opens /files/<ticket> in a new tab. A ticket works once, for one
 * minute, for that person only; the permission check runs again when it is used, so a copied or
 * forwarded link does not work.
 */
const TICKET_TTL_MS = 60 * 1000
const MODULE = 'drawings'

const revisionSelect = {
  id: true,
  status: true,
  revisionLabel: true,
  uploadedById: true,
  driveFileId: true,
  storageConnectionId: true,
  fileName: true,
  extension: true,
  mimeType: true,
  sizeBytes: true,
  document: {
    select: { id: true, projectId: true, kind: true, status: true, docNumber: true, title: true, disciplineId: true, currentGfcRevisionId: true, latestIssuedRevisionId: true, deletedAt: true, createdById: true },
  },
}

async function checkAccess(req, revisionId) {
  const revision = await prisma.documentRevision.findUnique({ where: { id: revisionId }, select: revisionSelect })
  if (!revision || revision.document.deletedAt) throw notFound('File not found')
  const ctx = await drawingContext(req, revision.document.projectId)
  if (canOpenFile(ctx, revision.document, revision)) return revision
  const seesDocument = canSeeDocument(ctx, revision.document, { uploadedByMe: revision.uploadedById === req.user.id })
  if (seesDocument && revision.driveFileId) throw forbidden('You can open the current version of this drawing, but not this one.')
  throw notFound('File not found')
}

/** Step 1 (signed in): a one-minute, single-use address for viewing or downloading. */
export async function createTicket(req, revisionId, { disposition }) {
  const revision = await checkAccess(req, revisionId)
  const token = randomToken()
  const inline = disposition === 'inline' && FILE_TYPES[revision.extension]?.preview
  await prisma.$transaction([
    prisma.fileAccessTicket.deleteMany({ where: { expiresAt: { lt: new Date(Date.now() - 24 * 60 * 60 * 1000) } } }),
    prisma.fileAccessTicket.create({
      data: { tokenHash: sha256(token), userId: req.user.id, revisionId, disposition: inline ? 'inline' : 'attachment', expiresAt: new Date(Date.now() + TICKET_TTL_MS), ipAddress: req.ip },
    }),
  ])
  return { path: `/files/${token}`, disposition: inline ? 'inline' : 'attachment', expiresInSeconds: TICKET_TTL_MS / 1000 }
}

/** A plain page for a link that no longer works (opened in a browser tab, so not JSON). */
function sendGone(res, status, message) {
  res
    .status(status)
    .set('Cache-Control', 'no-store')
    .type('html')
    .send(
      `<!doctype html><meta charset="utf-8"><title>Link no longer works</title><body style="font-family:system-ui,sans-serif;background:#F7F3EB;color:#302116;display:grid;place-items:center;min-height:100vh;margin:0"><main style="max-width:28rem;padding:2rem;text-align:center"><h1 style="font-weight:500">This link no longer works</h1><p>${message}</p></main>`,
    )
}

const contentDisposition = (type, fileName) => {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`
}

/** Step 2 (public address): checks the ticket and the person's access again, then streams the file. */
export async function streamFile(token, res, ipAddress) {
  const tokenHash = sha256(token)
  const claimed = await prisma.fileAccessTicket.updateMany({ where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } })
  if (!claimed.count) return sendGone(res, 410, 'For your security, file links work once and only for a minute. Go back to the drawing and click View or Download again.')
  const ticket = await prisma.fileAccessTicket.findUnique({ where: { tokenHash } })

  const user = await prisma.user.findFirst({ where: { id: ticket.userId, status: 'active', deletedAt: null }, select: { id: true } })
  if (!user) return sendGone(res, 403, 'Your account can no longer open this file.')
  let revision
  try {
    revision = await checkAccess({ user }, ticket.revisionId)
  } catch {
    return sendGone(res, 403, 'You no longer have access to this file.')
  }

  let stream
  let source
  try {
    // Always the account the file was uploaded to, not the current Primary.
    source = await resolveFileConnection(revision, revision.document.projectId)
    stream = await storage.openFile(source.token, revision.driveFileId)
  } catch (error) {
    if (error instanceof StorageAuthError) {
      if (source) await markNeedsReconnect(source.connection.id, error.message)
      return sendGone(res, 503, 'This project’s Google Drive needs to be connected again by the Principal Admin.')
    }
    return sendGone(res, 503, error.message ?? 'Google Drive could not be reached. Please try again in a few minutes.')
  }
  if (!stream) return sendGone(res, 404, 'The file is no longer in the project’s Google Drive. Please tell the Principal Admin.')

  await logActivity({
    actorId: user.id,
    projectId: revision.document.projectId,
    moduleKey: MODULE,
    action: ticket.disposition === 'inline' ? 'drawing.viewed' : 'drawing.downloaded',
    entityType: 'document_revision',
    entityId: revision.id,
    summary: `${revision.document.docNumber ?? revision.document.title} ${revision.revisionLabel} ${ticket.disposition === 'inline' ? 'viewed' : 'downloaded'}`,
    ipAddress,
  })

  res.status(200)
  res.set({
    'Content-Type': revision.mimeType ?? 'application/octet-stream',
    'Content-Disposition': contentDisposition(ticket.disposition, revision.fileName ?? `${revision.revisionLabel}.${revision.extension}`),
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...(revision.sizeBytes ? { 'Content-Length': String(revision.sizeBytes) } : {}),
  })
  try {
    await pipeline(stream, res)
  } catch {
    res.destroy()
  }
}
