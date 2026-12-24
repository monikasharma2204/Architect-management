import { prisma } from '../../config/db.js'
import { audit } from '../../lib/activity.js'
import { badRequest, HttpError, notFound } from '../../lib/httpError.js'
import { storage, StorageAuthError } from '../../integrations/storage/index.js'
import { drawingContext } from './drawings.access.js'
import { canSeeDocument, documentActions, P } from './drawings.policy.js'
import { markNeedsReconnect, tokensForRevisions } from './storage.service.js'

/**
 * Archive, restore, Move to Trash and recover (Principal Admin, and Admins holding the permissions).
 *
 * active ──archive──▶ archived ──Move to Trash──▶ deleted
 *   ▲                  │   ▲                        │
 *   └────restore───────┘   └────────recover─────────┘
 *
 * Safeguards:
 * - Only archived records can go to the Trash, so an active GFC drawing is never deleted in one step.
 * - Archiving a current GFC drawing needs an explicit confirmation (site teams lose it at once).
 * - Nothing is archived while a version is waiting for review.
 * - A drawing listed in an issued transmittal cannot go to the Trash: the transmittal must stay provable.
 * - Move to Trash needs a reason and the drawing number (or title) typed again.
 * Files go to the project's Google Drive Trash (recoverable there for 30 days); the record, its
 * versions and the audit trail always stay in the database.
 */
export const DRIVE_TRASH_DAYS = 30
const MODULE = 'drawings'
const DAY_MS = 24 * 60 * 60 * 1000

const label = (document) => [document.docNumber, document.title].filter(Boolean).join(' ')
const noun = (document) => (document.kind === 'drawing' ? 'drawing' : 'document')

async function load(req, documentId) {
  const document = await prisma.document.findFirst({
    where: { id: documentId, project: { deletedAt: null } },
    select: {
      id: true,
      projectId: true,
      kind: true,
      status: true,
      docNumber: true,
      docNumberKey: true,
      title: true,
      disciplineId: true,
      createdById: true,
      currentGfcRevisionId: true,
      latestIssuedRevisionId: true,
      deletedAt: true,
      project: { select: { archivedAt: true } },
    },
  })
  if (!document) throw notFound('Not found')
  const ctx = await drawingContext(req, document.projectId)
  if (!canSeeDocument(ctx, document, { uploadedByMe: document.createdById === req.user.id })) throw notFound('Not found')
  return { document, ctx }
}

const refuse = (message) => new HttpError(403, 'FORBIDDEN', message)

/** Archive: hidden from everyone except archive holders. Files stay where they are. */
export async function archiveDocument(req, documentId, { reason, confirmGfc }) {
  const { document, ctx } = await load(req, documentId)
  if (!ctx.permissions.has(P.archive)) throw refuse('You cannot archive drawings or documents.')
  if (document.project.archivedAt) throw badRequest('This project is archived; restore it first.')
  if (document.status !== 'active') throw badRequest(`This ${noun(document)} is already archived.`)
  if (document.currentGfcRevisionId && !confirmGfc) {
    throw new HttpError(409, 'CONFIRM_GFC', 'This is a current GFC drawing. Archiving it removes it from site teams and contractors at once. Please confirm.')
  }
  const pending = await prisma.documentRevision.findFirst({ where: { documentId, status: 'under_review' }, select: { id: true } })
  if (pending) throw new HttpError(409, 'REVIEW_PENDING', 'A version is waiting for review. Approve, reject or withdraw it before archiving.')

  await prisma.$transaction(async (tx) => {
    const moved = await tx.document.updateMany({
      where: { id: documentId, status: 'active' },
      data: { status: 'archived', archivedAt: new Date(), archivedById: req.user.id, archiveReason: reason || null, lockVersion: { increment: 1 } },
    })
    if (!moved.count) throw badRequest(`This ${noun(document)} was just changed by someone else. Please reload.`)
    await audit(
      req,
      { projectId: document.projectId, moduleKey: MODULE, action: `${noun(document)}.archived`, entityType: 'document', entityId: documentId, summary: `${label(document)} archived${reason ? `: ${reason}` : ''}` },
      tx,
    )
  })
  return result(req, documentId)
}

/** Restore an archived record to active. */
export async function restoreDocument(req, documentId) {
  const { document, ctx } = await load(req, documentId)
  if (!ctx.permissions.has(P.archive)) throw refuse('You cannot restore drawings or documents.')
  if (document.project.archivedAt) throw badRequest('This project is archived; restore it first.')
  if (document.status !== 'archived') throw badRequest(`Only archived ${noun(document)}s can be restored.`)
  await prisma.$transaction(async (tx) => {
    const moved = await tx.document.updateMany({
      where: { id: documentId, status: 'archived' },
      data: { status: 'active', archivedAt: null, archivedById: null, archiveReason: null, lockVersion: { increment: 1 } },
    })
    if (!moved.count) throw badRequest(`This ${noun(document)} was just changed by someone else. Please reload.`)
    await audit(req, { projectId: document.projectId, moduleKey: MODULE, action: `${noun(document)}.restored`, entityType: 'document', entityId: documentId, summary: `${label(document)} restored` }, tx)
  })
  return result(req, documentId)
}

/** Move to Trash: every version's file goes to the project's Drive Trash; the record is kept. */
export async function trashDocument(req, documentId, { reason, confirmText }) {
  const { document, ctx } = await load(req, documentId)
  if (!ctx.permissions.has(P.delete)) throw refuse('You cannot move drawings or documents to the Trash.')
  if (document.status !== 'archived') throw badRequest(`Archive this ${noun(document)} first. Only archived records can be moved to the Trash.`)
  const expected = (document.docNumber ?? document.title).trim().toUpperCase()
  if (confirmText.trim().toUpperCase() !== expected) throw badRequest(`Type ${document.docNumber ?? document.title} exactly to confirm.`)

  const transmitted = await prisma.transmittalItem.findFirst({
    where: { documentId, transmittal: { status: 'issued' } },
    select: { transmittal: { select: { number: true } } },
  })
  if (transmitted) {
    throw new HttpError(409, 'IN_TRANSMITTAL', `This drawing was issued in transmittal ${transmitted.transmittal.number}, so its files must be kept. Leave it archived instead.`)
  }

  const revisions = await prisma.documentRevision.findMany({
    where: { documentId, driveFileId: { not: null }, fileTrashedAt: null },
    select: { id: true, driveFileId: true, storageConnectionId: true },
  })
  // Versions may sit in different Google accounts; each is handled through its own.
  const access = await accessTo(revisions, document.projectId)

  // Trash the files first; if Drive fails part-way, take back what was trashed and change nothing.
  const done = []
  let current
  try {
    for (const revision of revisions) {
      current = access.get(revision.id)
      await storage.trashFile(access.get(revision.id).token, revision.driveFileId)
      done.push(revision)
    }
  } catch (error) {
    for (const revision of done) await storage.untrashFile(access.get(revision.id).token, revision.driveFileId).catch(() => {})
    throw driveError(error, current?.connectionId)
  }

  const now = new Date()
  await prisma.$transaction(async (tx) => {
    const moved = await tx.document.updateMany({
      where: { id: documentId, status: 'archived' },
      data: { status: 'deleted', deletedAt: now, deletedById: req.user.id, deleteReason: reason, lockVersion: { increment: 1 } },
    })
    if (!moved.count) throw badRequest(`This ${noun(document)} was just changed by someone else. Please reload.`)
    if (done.length) await tx.documentRevision.updateMany({ where: { id: { in: done.map((r) => r.id) } }, data: { fileTrashedAt: now } })
    await audit(
      req,
      {
        projectId: document.projectId,
        moduleKey: MODULE,
        action: `${noun(document)}.trashed`,
        entityType: 'document',
        entityId: documentId,
        summary: `${label(document)} moved to Trash: ${reason}`,
        metadata: { files: done.length },
      },
      tx,
    )
  })
  return result(req, documentId)
}

/** Recover from the Trash (back to archived). Works while Google still has the files, normally 30 days. */
export async function recoverDocument(req, documentId) {
  const { document, ctx } = await load(req, documentId)
  if (!ctx.permissions.has(P.delete)) throw refuse('You cannot recover drawings or documents.')
  if (document.status !== 'deleted') throw badRequest(`This ${noun(document)} is not in the Trash.`)
  if (document.docNumberKey) {
    const taken = await prisma.document.findFirst({
      where: { projectId: document.projectId, docNumberKey: document.docNumberKey, deletedAt: null, id: { not: documentId } },
      select: { id: true },
    })
    if (taken) throw new HttpError(409, 'DOC_NUMBER_TAKEN', `Number ${document.docNumber} has since been used by another record, so this one cannot be recovered under it.`)
  }

  const revisions = await prisma.documentRevision.findMany({
    where: { documentId, driveFileId: { not: null }, fileTrashedAt: { not: null }, fileGoneAt: null },
    select: { id: true, driveFileId: true, storageConnectionId: true },
  })
  // Versions may sit in different Google accounts; each is handled through its own.
  const access = await accessTo(revisions, document.projectId)
  const recovered = []
  const gone = []
  let current
  try {
    for (const revision of revisions) {
      current = access.get(revision.id)
      if (await storage.untrashFile(access.get(revision.id).token, revision.driveFileId)) recovered.push(revision.id)
      else gone.push(revision.id)
    }
  } catch (error) {
    // Put back what was already taken out, so the record and Drive agree.
    for (const id of recovered) {
      const revision = revisions.find((r) => r.id === id)
      await storage.trashFile(access.get(revision.id).token, revision.driveFileId).catch(() => {})
    }
    throw driveError(error, current?.connectionId)
  }

  const now = new Date()
  await prisma.$transaction(async (tx) => {
    const moved = await tx.document.updateMany({
      where: { id: documentId, status: 'deleted' },
      data: { status: 'archived', deletedAt: null, deletedById: null, archivedAt: now, archivedById: req.user.id, lockVersion: { increment: 1 } },
    })
    if (!moved.count) throw badRequest(`This ${noun(document)} was just changed by someone else. Please reload.`)
    if (recovered.length) await tx.documentRevision.updateMany({ where: { id: { in: recovered } }, data: { fileTrashedAt: null } })
    if (gone.length) await tx.documentRevision.updateMany({ where: { id: { in: gone } }, data: { fileGoneAt: now } })
    await audit(
      req,
      {
        projectId: document.projectId,
        moduleKey: MODULE,
        action: `${noun(document)}.recovered`,
        entityType: 'document',
        entityId: documentId,
        summary: `${label(document)} recovered from Trash${gone.length ? ` (${gone.length} file(s) no longer in Google Drive)` : ''}`,
        metadata: { recovered: recovered.length, gone: gone.length },
      },
      tx,
    )
  })
  return { ...(await result(req, documentId)), filesRecovered: recovered.length, filesGone: gone.length }
}

async function accessTo(revisions, projectId) {
  try {
    return await tokensForRevisions(revisions, projectId)
  } catch (error) {
    throw driveError(error)
  }
}

function driveError(error, connectionId) {
  if (error instanceof HttpError) return error
  if (error instanceof StorageAuthError) {
    if (connectionId) markNeedsReconnect(connectionId, error.message).catch(() => {})
    return new HttpError(409, 'STORAGE_RECONNECT_NEEDED', 'This project’s Google Drive needs to be connected again by the Principal Admin.')
  }
  return new HttpError(502, 'STORAGE_UNAVAILABLE', 'Google Drive could not be reached, so nothing was changed. Please try again in a few minutes.')
}

async function result(req, documentId) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: { id: true, projectId: true, kind: true, status: true, disciplineId: true, archivedAt: true, archiveReason: true, deletedAt: true, deleteReason: true },
  })
  const { projectId, ...rest } = document
  const ctx = await drawingContext(req, projectId)
  return { ...rest, recoverableUntil: recoverableUntil(document.deletedAt), actions: documentActions(ctx, document) }
}

export const recoverableUntil = (deletedAt) => (deletedAt ? new Date(deletedAt.getTime() + DRIVE_TRASH_DAYS * DAY_MS) : null)
