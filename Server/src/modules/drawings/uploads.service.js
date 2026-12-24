import { Prisma } from '@prisma/client'
import { prisma } from '../../config/db.js'
import { ALLOWED_EXTENSIONS, FILE_TYPES, matchesSignature, SETTING_KEYS, SIGNATURE_BYTES } from '../../config/drawings.js'
import { audit } from '../../lib/activity.js'
import { badRequest, forbidden, HttpError, notFound } from '../../lib/httpError.js'
import { open, seal } from '../../lib/secretBox.js'
import { storage, StorageAuthError, StorageQuotaError, StorageSessionExpiredError } from '../../integrations/storage/index.js'
import { drawingContext } from './drawings.access.js'
import { canSeeDocument, canUpload, initialRevisionState } from './drawings.policy.js'
import { folderInProject } from './folders.service.js'
import { getSetting, uploadLimit } from './settings.service.js'
import { connectionToken, ensureFolders, markNeedsReconnect, refreshQuota, uploadConnection } from './storage.service.js'

/**
 * Resumable uploads: browser → Server (8 MB chunks) → the project's Google Drive.
 *
 * 1. start   checks everything that can be checked before a byte is sent (type, size, number,
 *            discipline, permission, pending review) and opens a Drive upload session.
 * 2. chunk   forwards each chunk in order. A dropped connection resumes from `receivedBytes`.
 *            The first chunk's bytes must match the file type.
 * 3. complete creates the drawing or revision in one transaction and applies the lifecycle rules
 *            (Architect GFC goes live and supersedes the old GFC; everyone else goes Under Review).
 * Only the person who started an upload can see or touch it.
 */
export const CHUNK_SIZE = 8 * 1024 * 1024 // a multiple of 256 KB, as Drive requires
const UPLOAD_TTL_MS = 24 * 60 * 60 * 1000
const MAX_OPEN_UPLOADS = 20
const MODULE = 'drawings'

const httpError = (status, code, message, details) => new HttpError(status, code, message, details)

const extensionOf = (fileName) => {
  const dot = fileName.lastIndexOf('.')
  return dot > 0 ? fileName.slice(dot + 1).toLowerCase() : ''
}

const sizeText = (bytes) => `${Math.round(bytes / (1024 * 1024))} MB`

async function activeProject(projectId) {
  const project = await prisma.project.findFirst({ where: { id: projectId, deletedAt: null }, select: { id: true, code: true, archivedAt: true } })
  if (!project) throw notFound('Project not found')
  if (project.archivedAt) throw badRequest('This project is archived, so nothing can be uploaded.')
  return project
}

async function activeIssueStatuses(db = prisma) {
  return db.drawingIssueStatus.findMany({ where: { isActive: true }, select: { id: true, key: true, name: true, isGfc: true, selectableByArchitect: true } })
}

/** Checks the request against the rules and returns what the upload will create. */
async function planUpload(req, projectId, body) {
  const ctx = await drawingContext(req, projectId)
  const extension = extensionOf(body.fileName)
  if (!ALLOWED_EXTENSIONS.includes(extension)) {
    throw httpError(400, 'FILE_TYPE_NOT_ALLOWED', `This type of file cannot be uploaded. Allowed: ${ALLOWED_EXTENSIONS.map((e) => e.toUpperCase()).join(', ')}.`)
  }
  const maxBytes = await uploadLimit()
  if (body.size > maxBytes) throw httpError(400, 'FILE_TOO_LARGE', `The file is larger than the ${sizeText(maxBytes)} limit.`, { maxBytes })

  let document = null
  let discipline = null
  let kind = 'drawing'
  if (body.target === 'new_revision') {
    document = await prisma.document.findFirst({
      where: { id: body.documentId, projectId, deletedAt: null },
      select: { id: true, kind: true, status: true, title: true, docNumber: true, disciplineId: true, currentGfcRevisionId: true, latestRevisionId: true, createdById: true },
    })
    if (!document || !canSeeDocument(ctx, document, { uploadedByMe: document.createdById === req.user.id })) throw notFound('Drawing not found')
    kind = document.kind
    const noun = kind === 'drawing' ? 'drawing' : 'document'
    if (document.status !== 'active') throw badRequest(`This ${noun} is archived. Restore it before uploading a new version.`)
    if (!canUpload(ctx, kind, document.disciplineId)) throw forbidden(`You cannot upload new versions of this ${noun}.`)
    if (document.disciplineId) discipline = await prisma.discipline.findUnique({ where: { id: document.disciplineId }, select: { id: true, key: true } })
  } else if (body.target === 'new_document') {
    kind = 'document'
    const fields = body.document
    if (fields.disciplineId) {
      discipline = await prisma.discipline.findFirst({ where: { id: fields.disciplineId, isActive: true }, select: { id: true, key: true } })
      if (!discipline) throw badRequest('Choose a discipline from the list.')
    }
    if (!canUpload(ctx, 'document', discipline?.id ?? null)) throw forbidden('You cannot upload documents here.')
    if (fields.docNumber) {
      const taken = await prisma.document.findFirst({ where: { projectId, docNumberKey: fields.docNumber.trim().toUpperCase(), deletedAt: null }, select: { id: true } })
      if (taken) throw httpError(409, 'DOC_NUMBER_TAKEN', `Number ${fields.docNumber} is already used in this project.`)
    }
    if (fields.linkedDocumentId) {
      const linked = await prisma.document.findFirst({
        where: { id: fields.linkedDocumentId, projectId, status: 'active' },
        select: { id: true, kind: true, status: true, disciplineId: true, currentGfcRevisionId: true, createdById: true },
      })
      if (!linked || !canSeeDocument(ctx, linked, { uploadedByMe: linked.createdById === req.user.id })) throw badRequest('Choose a drawing from this project to link to.')
    }
    if (fields.taskId) {
      const task = await prisma.task.findFirst({ where: { id: fields.taskId, projectId, deletedAt: null }, select: { id: true } })
      if (!task) throw badRequest('Choose a task from this project to link to.')
    }
  } else {
    discipline = await prisma.discipline.findFirst({ where: { id: body.drawing.disciplineId, isActive: true }, select: { id: true, key: true } })
    if (!discipline) throw badRequest('Choose a discipline from the list.')
    if (!canUpload(ctx, 'drawing', discipline.id)) throw forbidden('You cannot upload drawings in this discipline.')
    const docNumberKey = body.drawing.docNumber.trim().toUpperCase()
    const taken = await prisma.document.findFirst({ where: { projectId, docNumberKey, deletedAt: null }, select: { id: true } })
    if (taken) throw httpError(409, 'DOC_NUMBER_TAKEN', `Drawing number ${body.drawing.docNumber} is already used in this project. Upload a new version of that drawing instead.`)
  }

  const statuses = await activeIssueStatuses()
  const state = initialRevisionState(ctx, kind, body.issueStatusKey, statuses)
  if (!state) throw badRequest('Choose a status from the list.')
  if (document && state.status === 'under_review') {
    const pending = await prisma.documentRevision.findFirst({ where: { documentId: document.id, status: 'under_review' }, select: { id: true } })
    if (pending) throw httpError(409, 'REVIEW_PENDING', 'A version of this drawing is already waiting for review. Wait for the decision, or withdraw it, before sending another.')
  }
  return { ctx, extension, maxBytes, document, discipline, state, kind }
}

/** Step 1: checks and opens the Drive upload session. */
export async function startUpload(req, projectId, body) {
  await activeProject(projectId)
  const plan = await planUpload(req, projectId, body)
  const folderId = (body.drawing ?? body.document)?.folderId
  if (folderId && !(await folderInProject(projectId, folderId))) throw badRequest('That folder no longer exists. Choose another one.')

  const openCount = await prisma.uploadSession.count({ where: { userId: req.user.id, status: { in: ['open', 'uploaded'] }, expiresAt: { gt: new Date() } } })
  if (openCount >= MAX_OPEN_UPLOADS) throw httpError(429, 'TOO_MANY_UPLOADS', 'You have too many unfinished uploads. Finish or cancel some first.')

  const { connection, token } = await uploadConnection(req, projectId, body.storageConnectionId)
  // Refuse up front when that Google account cannot hold the file (figures at most 5 minutes old).
  const quota = await refreshQuota(connection.id, { maxAgeMs: 5 * 60 * 1000 })
  if (quota?.availableBytes != null && quota.availableBytes < body.size) throw storageFailure(new StorageQuotaError(), connection.id)
  // Drawings go in their discipline's folder; other documents in Documents.
  const folderOf = (folders) => (plan.kind === 'drawing' ? folders?.disciplines?.[plan.discipline.key] : folders?.documents)
  let parentId = folderOf(connection.folderIds)
  if (!parentId) parentId = folderOf((await ensureFolders(connection.id)).folderIds)

  const number = plan.document ? (plan.document.docNumber ?? plan.document.title) : body.target === 'new_document' ? (body.document.docNumber || body.document.title).trim() : body.drawing.docNumber.trim()
  const mimeType = FILE_TYPES[plan.extension].mime
  let sessionUri
  try {
    sessionUri = await storage.startResumable(token, { name: `${number} - ${body.fileName}`, parentId, mimeType, size: body.size })
  } catch (error) {
    throw storageFailure(error, connection.id)
  }

  const upload = await prisma.uploadSession.create({
    data: {
      projectId,
      userId: req.user.id,
      storageConnectionId: connection.id,
      driveFolderId: parentId,
      documentId: plan.document?.id ?? null,
      target: {
        kind: body.target,
        drawing: body.target === 'new_drawing' ? { ...body.drawing, docNumber: body.drawing.docNumber.trim(), title: body.drawing.title.trim() } : null,
        document: body.target === 'new_document' ? { ...body.document, docNumber: body.document.docNumber?.trim() || null, title: body.document.title.trim() } : null,
        disciplineId: plan.discipline?.id ?? null,
        state: plan.state,
        notes: body.notes?.trim() || null,
      },
      fileName: body.fileName,
      extension: plan.extension,
      mimeType,
      totalBytes: BigInt(body.size),
      encryptedSessionUri: seal(sessionUri),
      expiresAt: new Date(Date.now() + UPLOAD_TTL_MS),
    },
  })
  return { uploadId: upload.id, chunkSize: CHUNK_SIZE, maxBytes: plan.maxBytes, receivedBytes: 0, totalBytes: body.size, willBe: plan.state.status }
}

function storageFailure(error, connectionId) {
  if (error instanceof StorageAuthError) {
    if (connectionId) markNeedsReconnect(connectionId, error.message).catch(() => {})
    return httpError(409, 'STORAGE_RECONNECT_NEEDED', 'This project’s Google Drive needs to be connected again by the Principal Admin.')
  }
  if (error instanceof StorageSessionExpiredError) return httpError(410, 'UPLOAD_EXPIRED', error.message)
  if (error instanceof StorageQuotaError) return httpError(507, 'STORAGE_FULL', error.message)
  if (error instanceof HttpError) return error
  return httpError(502, 'STORAGE_UNAVAILABLE', 'Google Drive could not be reached. Your upload is kept; try again in a moment.')
}

/** The caller's own upload, or 404 (never reveals other people's uploads). */
async function ownUpload(req, uploadId) {
  const upload = await prisma.uploadSession.findFirst({ where: { id: uploadId, userId: req.user.id } })
  if (!upload) throw notFound('Upload not found')
  return upload
}

const view = (upload) => ({
  id: upload.id,
  status: upload.status,
  fileName: upload.fileName,
  totalBytes: Number(upload.totalBytes),
  receivedBytes: Number(upload.receivedBytes),
  chunkSize: CHUNK_SIZE,
  error: upload.error,
  documentId: upload.documentId,
  revisionId: upload.resultRevisionId,
  expiresAt: upload.expiresAt,
})

async function expireIfDue(upload) {
  if (['open', 'uploaded'].includes(upload.status) && upload.expiresAt < new Date()) {
    await prisma.uploadSession.update({ where: { id: upload.id }, data: { status: 'expired', error: 'The upload was not finished within 24 hours.' } })
    throw httpError(410, 'UPLOAD_EXPIRED', 'This upload was not finished within 24 hours. Please start it again.')
  }
}

/** Parses "bytes start-end/total". */
function parseRange(header) {
  const match = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(header ?? '')
  if (!match) throw badRequest('Missing or invalid Content-Range header')
  const [start, end, total] = match.slice(1).map(Number)
  if (end < start) throw badRequest('Invalid Content-Range header')
  return { start, end, total }
}

/** Step 2: forwards one chunk to Drive. */
export async function putChunk(req, uploadId, contentRange, body) {
  const upload = await ownUpload(req, uploadId)
  await expireIfDue(upload)
  if (upload.status === 'uploaded' || upload.status === 'completed') return view(upload)
  if (upload.status !== 'open') throw httpError(409, 'UPLOAD_CLOSED', 'This upload was cancelled or failed. Please start it again.')

  const total = Number(upload.totalBytes)
  const { start, end, total: claimed } = parseRange(contentRange)
  const length = body?.length ?? 0
  if (claimed !== total || end - start + 1 !== length || length === 0) throw badRequest('The chunk does not match the Content-Range header.')
  if (length > CHUNK_SIZE) throw badRequest(`Chunks may be at most ${CHUNK_SIZE} bytes.`)
  const last = end === total - 1
  if (!last && length % (256 * 1024) !== 0) throw badRequest('Chunks other than the last must be a multiple of 256 KB.')

  if (start === 0 && !matchesSignature(upload.extension, body.subarray(0, SIGNATURE_BYTES))) {
    await prisma.uploadSession.update({ where: { id: upload.id }, data: { status: 'failed', error: 'File contents do not match its type.' } })
    await storage.cancelResumable(open(upload.encryptedSessionUri))
    throw httpError(400, 'FILE_TYPE_MISMATCH', `This file is not a real ${upload.extension.toUpperCase()} file. Please check the file and try again.`)
  }

  // One chunk at a time per upload, even if the browser retries while a chunk is still in flight.
  return prisma.$transaction(
    async (tx) => {
      const [{ locked }] = await tx.$queryRaw`SELECT pg_try_advisory_xact_lock(hashtext(${`upload:${upload.id}`})) AS locked`
      if (!locked) throw httpError(409, 'UPLOAD_BUSY', 'This part is still being sent. Wait a moment and try again.')
      const fresh = await tx.uploadSession.findUnique({ where: { id: upload.id } })
      if (fresh.status !== 'open') return view(fresh)
      if (start !== Number(fresh.receivedBytes)) {
        throw httpError(409, 'OFFSET_MISMATCH', 'Resume from the byte the Server already has.', { receivedBytes: Number(fresh.receivedBytes) })
      }

      let result
      try {
        result = await storage.uploadChunk(open(fresh.encryptedSessionUri), { start, total, body })
      } catch (error) {
        if (error instanceof StorageSessionExpiredError) {
          await tx.uploadSession.update({ where: { id: upload.id }, data: { status: 'expired', error: error.message } })
        }
        throw storageFailure(error, upload.storageConnectionId)
      }

      if (!result.done) {
        const saved = await tx.uploadSession.update({ where: { id: upload.id }, data: { receivedBytes: BigInt(result.received) } })
        return view(saved)
      }
      if (result.file.size !== total) {
        const failed = await tx.uploadSession.update({ where: { id: upload.id }, data: { status: 'failed', driveFileId: result.file.id, error: 'Drive stored a different size than expected.' } })
        return view(failed)
      }
      const saved = await tx.uploadSession.update({
        where: { id: upload.id },
        data: { status: 'uploaded', receivedBytes: BigInt(total), driveFileId: result.file.id, md5Checksum: result.file.md5Checksum, encryptedSessionUri: null },
      })
      return view(saved)
    },
    { timeout: 120_000, maxWait: 10_000 },
  )
}

/** Progress of an upload, re-synced with Drive so a reloaded page resumes at the right byte. */
export async function getUpload(req, uploadId) {
  const upload = await ownUpload(req, uploadId)
  if (upload.status !== 'open' || !upload.encryptedSessionUri) return view(upload)
  await expireIfDue(upload)
  try {
    const result = await storage.queryOffset(open(upload.encryptedSessionUri), { total: Number(upload.totalBytes) })
    if (!result.done && result.received !== Number(upload.receivedBytes)) {
      // Only ever move to what Drive really holds.
      const saved = await prisma.uploadSession.updateMany({ where: { id: upload.id, status: 'open' }, data: { receivedBytes: BigInt(result.received) } })
      if (saved.count) return view({ ...upload, receivedBytes: BigInt(result.received) })
    }
  } catch (error) {
    if (error instanceof StorageSessionExpiredError) {
      const expired = await prisma.uploadSession.update({ where: { id: upload.id }, data: { status: 'expired', error: error.message } })
      return view(expired)
    }
    // Drive unreachable: report what we know.
  }
  return view(upload)
}

/** Step 3: creates the drawing or revision. Calling it again returns the same result. */
export async function completeUpload(req, uploadId) {
  const upload = await ownUpload(req, uploadId)
  if (upload.status === 'completed') return { ...view(upload), alreadyCompleted: true }
  if (upload.status !== 'uploaded') throw httpError(409, 'UPLOAD_NOT_FINISHED', 'The file has not finished uploading yet.')
  await activeProject(upload.projectId)

  // Permissions and rules may have changed since the upload started: check them again.
  const target = upload.target
  const body =
    target.kind === 'new_revision'
      ? { target: 'new_revision', documentId: upload.documentId, fileName: upload.fileName, size: 0, issueStatusKey: target.state.issueStatusKey }
      : target.kind === 'new_document'
        ? { target: 'new_document', document: { ...target.document, docNumber: target.document.docNumber ?? undefined }, fileName: upload.fileName, size: 0 }
        : { target: 'new_drawing', drawing: target.drawing, fileName: upload.fileName, size: 0, issueStatusKey: target.state.issueStatusKey }
  const plan = await planUpload(req, upload.projectId, body)
  const state = plan.state // recomputed: e.g. someone who lost upload_gfc now goes to Under Review

  const [prefix, statuses, role] = await Promise.all([getSetting(SETTING_KEYS.revisionPrefix), activeIssueStatuses(), uploaderRoleKey(req, upload.projectId)])
  const issueStatus = statuses.find((s) => s.key === state.issueStatusKey)

  try {
    return await prisma.$transaction(async (tx) => {
      // Claim the upload: a second, simultaneous "complete" stops here.
      const claimed = await tx.uploadSession.updateMany({ where: { id: upload.id, status: 'uploaded' }, data: { status: 'completed' } })
      if (!claimed.count) throw httpError(409, 'UPLOAD_NOT_FINISHED', 'This upload is already being completed.')
      // Held until the file is recorded, so the account cannot be disconnected in between.
      if (upload.storageConnectionId) {
        const [account] = await tx.$queryRaw`SELECT status::text AS status FROM project_storage_connections WHERE id = ${upload.storageConnectionId}::uuid FOR SHARE`
        if (!account || account.status === 'disconnected') throw httpError(409, 'STORAGE_NOT_CONNECTED', 'The Google Drive this file was sent to has been disconnected. Please upload it again.')
      }

      // A folder deleted while the file was uploading does not fail the upload: it is filed later.
      const folder = await folderInProject(upload.projectId, (target.drawing ?? target.document)?.folderId, tx)
      let document
      if (target.kind === 'new_drawing') {
        const module = await tx.appModule.findUnique({ where: { key: MODULE }, select: { id: true } })
        document = await tx.document.create({
          data: {
            projectId: upload.projectId,
            moduleId: module?.id,
            kind: 'drawing',
            category: 'drawing',
            title: target.drawing.title,
            description: target.drawing.description || null,
            disciplineId: target.disciplineId,
            folderId: folder?.id ?? null,
            level: target.drawing.level || null,
            docNumber: target.drawing.docNumber,
            docNumberKey: target.drawing.docNumber.toUpperCase(),
            createdById: req.user.id,
          },
        })
      } else if (target.kind === 'new_document') {
        const module = await tx.appModule.findUnique({ where: { key: MODULE }, select: { id: true } })
        const fields = target.document
        document = await tx.document.create({
          data: {
            projectId: upload.projectId,
            moduleId: module?.id,
            kind: 'document',
            category: fields.category,
            title: fields.title,
            description: fields.description || null,
            disciplineId: target.disciplineId,
            folderId: folder?.id ?? null,
            level: fields.level || null,
            docNumber: fields.docNumber || null,
            docNumberKey: fields.docNumber ? fields.docNumber.toUpperCase() : null,
            linkedDocumentId: fields.linkedDocumentId || null,
            taskId: fields.taskId || null,
            createdById: req.user.id,
          },
        })
      } else {
        // Lock the drawing so two uploads cannot take the same version number or both become GFC.
        await tx.$queryRaw`SELECT id FROM documents WHERE id = ${upload.documentId}::uuid FOR UPDATE`
        document = await tx.document.findUnique({ where: { id: upload.documentId } })
        if (document.status !== 'active') throw badRequest('This record is archived. Restore it before uploading a new version.')
      }

      const revisionNo = document.nextRevisionNo
      const latest = document.latestRevisionId ? await tx.documentRevision.findUnique({ where: { id: document.latestRevisionId } }) : null
      const resubmissionOfId = latest?.status === 'rejected' && latest.uploadedById === req.user.id ? latest.id : null

      const revision = await tx.documentRevision.create({
        data: {
          documentId: document.id,
          revisionNo,
          revisionLabel: `${prefix}${revisionNo}`,
          status: state.status,
          issueStatusId: issueStatus?.id ?? null,
          driveFileId: upload.driveFileId,
          driveFolderId: upload.driveFolderId,
          storageConnectionId: upload.storageConnectionId,
          fileName: upload.fileName,
          extension: upload.extension,
          mimeType: upload.mimeType,
          sizeBytes: upload.totalBytes,
          md5Checksum: upload.md5Checksum,
          notes: target.notes,
          uploadedById: req.user.id,
          uploaderRoleKey: role,
          resubmissionOfId,
        },
      })

      const pointers = { latestRevisionId: revision.id, nextRevisionNo: revisionNo + 1, lockVersion: { increment: 1 } }
      if (state.status === 'gfc') {
        if (document.currentGfcRevisionId) {
          await tx.document.update({ where: { id: document.id }, data: { currentGfcRevisionId: null } })
          await tx.documentRevision.update({ where: { id: document.currentGfcRevisionId }, data: { status: 'superseded', supersededAt: new Date() } })
        }
        Object.assign(pointers, { currentGfcRevisionId: revision.id, latestIssuedRevisionId: revision.id })
      } else if (state.status === 'issued') {
        pointers.latestIssuedRevisionId = revision.id
      }
      await tx.document.update({ where: { id: document.id }, data: pointers })

      const label = [document.docNumber, document.title, revision.revisionLabel].filter(Boolean).join(' ')
      if (state.status === 'under_review') {
        await tx.approval.create({
          data: { projectId: upload.projectId, entityType: 'document_revision', entityId: revision.id, title: `Drawing – ${label}`, requestedById: req.user.id },
        })
      }
      await tx.uploadSession.update({ where: { id: upload.id }, data: { resultRevisionId: revision.id, documentId: document.id } })
      await audit(
        req,
        {
          projectId: upload.projectId,
          moduleKey: MODULE,
          action:
            document.kind === 'document'
              ? 'document.uploaded'
              : state.status === 'gfc'
                ? 'drawing.issued_gfc'
                : state.status === 'under_review'
                  ? 'drawing.submitted'
                  : 'drawing.issued',
          entityType: 'document_revision',
          entityId: revision.id,
          summary: document.kind === 'document' ? `${label} uploaded` : `${label} uploaded as ${issueStatus?.name ?? 'Under Review'}`,
          metadata: { documentId: document.id, fileName: upload.fileName, sizeBytes: Number(upload.totalBytes) },
        },
        tx,
      )
      return { ...view({ ...upload, status: 'completed', documentId: document.id, resultRevisionId: revision.id }), revisionLabel: revision.revisionLabel, revisionStatus: state.status }
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const fields = String(error.meta?.target ?? error.meta?.modelName ?? '')
      if (fields.includes('docNumberKey') || fields.includes('documents')) {
        throw httpError(409, 'DOC_NUMBER_TAKEN', 'This drawing number was just used by someone else. Upload it as a new version of that drawing instead.')
      }
      throw httpError(409, 'REVIEW_PENDING', 'A version of this drawing is already waiting for review.')
    }
    throw error
  }
}

async function uploaderRoleKey(req, projectId) {
  const member = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId: req.user.id } },
    select: { role: { select: { key: true } } },
  })
  if (member?.role?.key) return member.role.key
  const global = await prisma.userRole.findFirst({ where: { userId: req.user.id }, select: { role: { select: { key: true } } } })
  return global?.role.key ?? null
}

/** Cancels an unfinished upload; a file already in Drive goes to its Trash. */
export async function cancelUpload(req, uploadId) {
  const upload = await ownUpload(req, uploadId)
  if (upload.status === 'completed') throw httpError(409, 'UPLOAD_COMPLETED', 'This upload is finished; it cannot be cancelled.')
  if (!['open', 'uploaded'].includes(upload.status)) return view(upload)
  const claimed = await prisma.uploadSession.updateMany({ where: { id: upload.id, status: upload.status }, data: { status: 'cancelled', error: null } })
  if (!claimed.count) return view(await ownUpload(req, uploadId))
  if (upload.encryptedSessionUri) await storage.cancelResumable(open(upload.encryptedSessionUri))
  if (upload.driveFileId && upload.storageConnectionId) {
    try {
      const { token } = await connectionToken(upload.storageConnectionId)
      await storage.trashFile(token, upload.driveFileId)
    } catch {
      // The file stays in Drive; it is not linked to any drawing.
    }
  }
  return view({ ...upload, status: 'cancelled' })
}

/** The caller's unfinished uploads on a project (for the "resume" tray after a reload). */
export async function listMyUploads(req, projectId) {
  const rows = await prisma.uploadSession.findMany({
    where: { projectId, userId: req.user.id, status: { in: ['open', 'uploaded'] }, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
    take: MAX_OPEN_UPLOADS,
  })
  return rows.map((row) => ({ ...view(row), drawing: row.target?.drawing ?? row.target?.document ?? null }))
}
