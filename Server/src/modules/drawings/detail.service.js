import { prisma } from '../../config/db.js'
import { notFound } from '../../lib/httpError.js'
import { drawingContext } from './drawings.access.js'
import { recoverableUntil } from './lifecycle.service.js'
import { canDecide, canListRevision, canOpenFile, canSeeDocument, canWithdraw, documentActions, P, seesUnreleased } from './drawings.policy.js'

/**
 * One drawing's page: its details, the current GFC, every version this person may list, the
 * review comments on those versions and (for reviewers and history holders) the activity.
 *
 * - Anything the person may not see answers 404, so drawing ids cannot be probed.
 * - Versions are listed by the same policy as the register; a version's file is offered only when
 *   canOpenFile allows it (older GFC files: Principal Admin and Admin only, others see the label).
 * - File addresses (Drive ids) are never returned.
 */
const ACTIVITY_LIMIT = 50

const revisionSelect = {
  id: true,
  revisionNo: true,
  revisionLabel: true,
  status: true,
  uploadedAt: true,
  uploadedById: true,
  fileName: true,
  extension: true,
  sizeBytes: true,
  driveFileId: true,
  fileTrashedAt: true,
  fileGoneAt: true,
  notes: true,
  reviewComment: true,
  reviewedAt: true,
  supersededAt: true,
  resubmissionOfId: true,
  issueStatus: { select: { key: true, name: true, isGfc: true } },
  uploadedBy: { select: { id: true, name: true } },
  reviewedBy: { select: { id: true, name: true } },
  comments: {
    orderBy: { createdAt: 'asc' },
    select: { id: true, action: true, comment: true, createdAt: true, author: { select: { id: true, name: true } } },
  },
}

export async function getDrawing(req, documentId) {
  const document = await prisma.document.findFirst({
    where: { id: documentId },
    select: {
      id: true,
      projectId: true,
      kind: true,
      status: true,
      docNumber: true,
      title: true,
      description: true,
      level: true,
      disciplineId: true,
      createdById: true,
      createdAt: true,
      updatedAt: true,
      category: true,
      archivedAt: true,
      archiveReason: true,
      deletedAt: true,
      deleteReason: true,
      archivedBy: { select: { id: true, name: true } },
      deletedBy: { select: { id: true, name: true } },
      linkedDocument: { select: { id: true, docNumber: true, title: true, kind: true } },
      task: { select: { id: true, title: true } },
      currentGfcRevisionId: true,
      latestIssuedRevisionId: true,
      latestRevisionId: true,
      discipline: { select: { id: true, key: true, name: true, code: true } },
      folder: { select: { id: true, name: true } },
      project: { select: { id: true, code: true, name: true, deletedAt: true } },
      revisions: { orderBy: { revisionNo: 'desc' }, select: revisionSelect },
    },
  })
  if (!document || document.project.deletedAt) throw notFound('Drawing not found')

  const ctx = await drawingContext(req, document.projectId)
  const uploadedByMe = document.createdById === req.user.id || document.revisions.some((r) => r.uploadedById === req.user.id)
  if (!canSeeDocument(ctx, document, { uploadedByMe })) throw notFound('Drawing not found')

  const listed = document.revisions.filter((revision) => canListRevision(ctx, document, revision))
  const revisions = listed.map(({ driveFileId, sizeBytes, ...revision }) => ({
    ...revision,
    sizeBytes: sizeBytes == null ? null : Number(sizeBytes),
    hasFile: Boolean(driveFileId),
    isCurrentGfc: revision.id === document.currentGfcRevisionId,
    canOpen: canOpenFile(ctx, document, { ...revision, driveFileId }),
    canDecide: canDecide(ctx, document, revision),
    canWithdraw: canWithdraw(ctx, document, revision),
  }))

  const showActivity = ctx.permissions.has(P.viewHistory) || seesUnreleased(ctx)
  const activity = showActivity ? await loadActivity(document.id, listed.map((r) => r.id)) : null

  const { revisions: _r, project, createdById: _c, ...rest } = document
  return {
    ...rest,
    recoverableUntil: recoverableUntil(document.deletedAt),
    project: { id: project.id, code: project.code, name: project.name },
    currentGfc: revisions.find((r) => r.isCurrentGfc) ?? null,
    revisions,
    activity,
    actions: documentActions(ctx, document),
  }
}

async function loadActivity(documentId, revisionIds) {
  const rows = await prisma.activityLog.findMany({
    where: {
      OR: [
        { entityType: 'document', entityId: documentId },
        ...(revisionIds.length ? [{ entityType: 'document_revision', entityId: { in: revisionIds } }] : []),
      ],
    },
    orderBy: { createdAt: 'desc' },
    take: ACTIVITY_LIMIT,
    select: { id: true, action: true, summary: true, createdAt: true, entityId: true, actor: { select: { id: true, name: true } } },
  })
  return rows
}
