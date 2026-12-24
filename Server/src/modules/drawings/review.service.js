import { prisma } from '../../config/db.js'
import { audit } from '../../lib/activity.js'
import { badRequest, forbidden, HttpError, notFound } from '../../lib/httpError.js'
import { disciplineWhere, drawingContext } from './drawings.access.js'
import { canDecide, canWithdraw, P, seesUnreleased } from './drawings.policy.js'

/**
 * Review of Under Review revisions (client rules, 17 Dec 2026):
 * - Approve (Architect, Admin or Principal Admin; Admin added 24 Dec 2026): becomes GFC at once, the previous GFC is superseded.
 * - Reject: a comment of at least 10 characters; the uploader fixes it and uploads a resubmission.
 * - Withdraw: the uploader, before anyone decides.
 * Each decision runs in one transaction with the drawing row locked, so two people deciding at the
 * same moment cannot both succeed, and an older version can never replace a newer GFC.
 */
const MODULE = 'drawings'

const revisionInclude = {
  document: {
    select: { id: true, projectId: true, kind: true, status: true, docNumber: true, title: true, disciplineId: true, currentGfcRevisionId: true, deletedAt: true },
  },
}

async function loadRevision(req, revisionId, { anyStatus = false } = {}) {
  const revision = await prisma.documentRevision.findUnique({ where: { id: revisionId }, include: revisionInclude })
  if (!revision || revision.document.deletedAt) throw notFound('Drawing version not found')
  const ctx = await drawingContext(req, revision.document.projectId)
  // Not allowed to see it at all → 404, so ids cannot be probed.
  const visible = seesUnreleased(ctx) || revision.uploadedById === req.user.id
  if (!visible || !ctx.permissions.has(P.view)) throw notFound('Drawing version not found')
  if (!anyStatus && revision.status !== 'under_review') {
    throw new HttpError(409, 'ALREADY_DECIDED', 'Someone has already dealt with this version. The page has been refreshed.')
  }
  return { revision, ctx }
}

const labelOf = (revision) => `${revision.document.docNumber} ${revision.document.title} ${revision.revisionLabel}`

/** Re-reads the revision with the drawing locked and checks it is still waiting for review. */
async function lockForDecision(tx, revision) {
  await tx.$queryRaw`SELECT id FROM documents WHERE id = ${revision.documentId}::uuid FOR UPDATE`
  const fresh = await tx.documentRevision.findUnique({ where: { id: revision.id }, include: revisionInclude })
  if (fresh.status !== 'under_review') {
    throw new HttpError(409, 'ALREADY_DECIDED', 'Someone has already dealt with this version. The page has been refreshed.')
  }
  if (fresh.document.status !== 'active') throw badRequest('This drawing is archived.')
  return fresh
}

async function closeApproval(tx, revisionId, status, req, remarks) {
  await tx.approval.updateMany({
    where: { entityType: 'document_revision', entityId: revisionId, status: 'pending' },
    data: { status, decidedById: req.user.id, decidedAt: new Date(), remarks: remarks ?? null },
  })
}

export async function approve(req, revisionId, { comment }) {
  const { revision, ctx } = await loadRevision(req, revisionId)
  if (!canDecide(ctx, revision.document, revision)) throw forbidden('Only an Architect, an Admin or the Principal Admin can approve drawings, and not their own upload.')

  return prisma.$transaction(async (tx) => {
    const fresh = await lockForDecision(tx, revision)
    const document = fresh.document
    const current = document.currentGfcRevisionId ? await tx.documentRevision.findUnique({ where: { id: document.currentGfcRevisionId } }) : null
    if (current && current.revisionNo > fresh.revisionNo) {
      throw new HttpError(409, 'STALE_REVISION', `${current.revisionLabel} is already the GFC drawing, so this older version cannot be approved. Reject it, or ask for a new version.`)
    }
    const gfc = await tx.drawingIssueStatus.findFirst({ where: { isGfc: true }, select: { id: true } })
    const now = new Date()
    if (current) {
      await tx.document.update({ where: { id: document.id }, data: { currentGfcRevisionId: null } })
      await tx.documentRevision.update({ where: { id: current.id }, data: { status: 'superseded', supersededAt: now } })
    }
    await tx.documentRevision.update({
      where: { id: fresh.id },
      data: { status: 'gfc', issueStatusId: gfc?.id ?? null, reviewedById: req.user.id, reviewedAt: now, reviewComment: comment || null },
    })
    await tx.document.update({
      where: { id: document.id },
      data: { currentGfcRevisionId: fresh.id, latestIssuedRevisionId: fresh.id, lockVersion: { increment: 1 } },
    })
    await tx.drawingReviewComment.create({ data: { revisionId: fresh.id, action: 'approved', comment: comment || null, authorId: req.user.id } })
    await closeApproval(tx, fresh.id, 'approved', req, comment)
    await audit(
      req,
      {
        projectId: document.projectId,
        moduleKey: MODULE,
        action: 'drawing.approved',
        entityType: 'document_revision',
        entityId: fresh.id,
        summary: `${labelOf(fresh)} approved as GFC${current ? ` (replaces ${current.revisionLabel})` : ''}`,
      },
      tx,
    )
    return { revisionId: fresh.id, documentId: document.id, status: 'gfc', revisionLabel: fresh.revisionLabel, superseded: current?.revisionLabel ?? null }
  })
}

export async function reject(req, revisionId, { comment }) {
  const { revision, ctx } = await loadRevision(req, revisionId)
  if (!canDecide(ctx, revision.document, revision)) throw forbidden('Only an Architect, an Admin or the Principal Admin can reject drawings, and not their own upload.')

  return prisma.$transaction(async (tx) => {
    const fresh = await lockForDecision(tx, revision)
    await tx.documentRevision.update({ where: { id: fresh.id }, data: { status: 'rejected', reviewedById: req.user.id, reviewedAt: new Date(), reviewComment: comment } })
    await tx.document.update({ where: { id: fresh.documentId }, data: { lockVersion: { increment: 1 } } })
    await tx.drawingReviewComment.create({ data: { revisionId: fresh.id, action: 'rejected', comment, authorId: req.user.id } })
    await closeApproval(tx, fresh.id, 'rejected', req, comment)
    await audit(
      req,
      {
        projectId: fresh.document.projectId,
        moduleKey: MODULE,
        action: 'drawing.rejected',
        entityType: 'document_revision',
        entityId: fresh.id,
        summary: `${labelOf(fresh)} returned with changes requested`,
      },
      tx,
    )
    return { revisionId: fresh.id, documentId: fresh.documentId, status: 'rejected', revisionLabel: fresh.revisionLabel }
  })
}

export async function withdraw(req, revisionId) {
  const { revision, ctx } = await loadRevision(req, revisionId)
  if (!canWithdraw(ctx, revision.document, revision)) throw forbidden('Only the person who uploaded this version can withdraw it, before it is reviewed.')

  return prisma.$transaction(async (tx) => {
    const fresh = await lockForDecision(tx, revision)
    await tx.documentRevision.update({ where: { id: fresh.id }, data: { status: 'withdrawn' } })
    await tx.drawingReviewComment.create({ data: { revisionId: fresh.id, action: 'withdrawn', authorId: req.user.id } })
    await closeApproval(tx, fresh.id, 'returned', req, 'Withdrawn by the uploader')
    await audit(
      req,
      {
        projectId: fresh.document.projectId,
        moduleKey: MODULE,
        action: 'drawing.withdrawn',
        entityType: 'document_revision',
        entityId: fresh.id,
        summary: `${labelOf(fresh)} withdrawn by the uploader`,
      },
      tx,
    )
    return { revisionId: fresh.id, documentId: fresh.documentId, status: 'withdrawn', revisionLabel: fresh.revisionLabel }
  })
}

const queueSelect = {
  id: true,
  revisionLabel: true,
  status: true,
  uploadedAt: true,
  uploadedById: true,
  fileName: true,
  extension: true,
  sizeBytes: true,
  notes: true,
  reviewComment: true,
  reviewedAt: true,
  resubmissionOfId: true,
  uploaderRoleKey: true,
  uploadedBy: { select: { id: true, name: true } },
  reviewedBy: { select: { id: true, name: true } },
  issueStatus: { select: { key: true, name: true } },
  document: {
    select: {
      id: true,
      docNumber: true,
      title: true,
      level: true,
      status: true,
      kind: true,
      disciplineId: true,
      currentGfcRevisionId: true,
      discipline: { select: { id: true, name: true } },
      currentGfcRevision: { select: { id: true, revisionLabel: true } },
    },
  },
}

const queueRow = (ctx, row) => ({
  ...row,
  sizeBytes: row.sizeBytes == null ? null : Number(row.sizeBytes),
  canDecide: canDecide(ctx, row.document, row),
  canWithdraw: canWithdraw(ctx, row.document, row),
})

/** Versions waiting for review that this person may decide (or, for viewers of unreleased work, see). */
export async function reviewQueue(req, projectId) {
  const ctx = await drawingContext(req, projectId)
  if (!ctx.permissions.has(P.approve) && !seesUnreleased(ctx)) throw forbidden()
  const rows = await prisma.documentRevision.findMany({
    where: { status: 'under_review', document: { projectId, status: 'active', deletedAt: null, kind: 'drawing', ...disciplineWhere(ctx) } },
    select: queueSelect,
    orderBy: { uploadedAt: 'asc' },
    take: 200,
  })
  return rows.map((row) => queueRow(ctx, row))
}

/** The signed-in person's own submissions with their outcome and the reviewer's comments. */
export async function mySubmissions(req, projectId) {
  const ctx = await drawingContext(req, projectId)
  if (!ctx.permissions.has(P.upload)) throw forbidden()
  const rows = await prisma.documentRevision.findMany({
    where: { uploadedById: req.user.id, document: { projectId, deletedAt: null, kind: 'drawing' } },
    select: queueSelect,
    orderBy: { uploadedAt: 'desc' },
    take: 200,
  })
  return rows.map((row) => queueRow(ctx, row))
}

/** Review history of one version (approve / reject / withdraw comments). */
export async function revisionComments(req, revisionId) {
  await loadRevision(req, revisionId, { anyStatus: true })
  return prisma.drawingReviewComment.findMany({
    where: { revisionId },
    orderBy: { createdAt: 'asc' },
    select: { id: true, action: true, comment: true, createdAt: true, author: { select: { id: true, name: true } } },
  })
}
