import { prisma } from '../../config/db.js'
import { audit } from '../../lib/activity.js'
import { badRequest, notFound } from '../../lib/httpError.js'
import { pageMeta, toPrismaPage } from '../../lib/pagination.js'
import { permittedProjectScope, requirePermission } from '../../lib/permissions.js'

/**
 * Permission needed to decide each kind of approval. New modules add a line here.
 * Anything not listed falls back to "approvals.decide".
 */
export const DECISION_PERMISSIONS = {
  document_revision: 'drawings.approve',
  purchase_order: 'procurement.approve',
  material_request: 'materials.approve',
  change_request: 'projects.approve',
  task: 'tasks.approve',
}

/** What happens to the underlying record when a decision is made. */
const APPLY_DECISION = {}

/** Types decided on their own module's screen, with its own rules (drawings: GFC, supersede, comments). */
const DECIDED_ELSEWHERE = { document_revision: 'Drawings are approved or rejected on the drawing page.' }

export const approvalSelect = {
  id: true,
  projectId: true,
  entityType: true,
  entityId: true,
  title: true,
  status: true,
  remarks: true,
  dueDate: true,
  createdAt: true,
  decidedAt: true,
  project: { select: { id: true, name: true } },
  requestedBy: { select: { id: true, name: true } },
  decidedBy: { select: { id: true, name: true } },
}

export async function listApprovals(req, { status, projectId, entityType, ...page }) {
  const where = { status, ...(entityType ? { entityType } : {}), ...(await permittedProjectScope(req, 'approvals.view', projectId)) }
  const [rows, total] = await Promise.all([
    prisma.approval.findMany({ where, select: approvalSelect, orderBy: { createdAt: 'desc' }, ...toPrismaPage(page) }),
    prisma.approval.count({ where }),
  ])
  return { data: rows, meta: pageMeta(page, total) }
}

export async function decide(req, id, { decision, remarks }) {
  const approval = await prisma.approval.findUnique({ where: { id } })
  if (!approval) throw notFound('Approval not found')
  if (approval.status !== 'pending') throw badRequest('This item has already been decided')
  if (DECIDED_ELSEWHERE[approval.entityType]) throw badRequest(DECIDED_ELSEWHERE[approval.entityType])

  await requirePermission(req, DECISION_PERMISSIONS[approval.entityType] ?? 'approvals.decide', approval.projectId ?? undefined)

  return prisma.$transaction(async (tx) => {
    const updated = await tx.approval.update({
      where: { id },
      data: { status: decision, remarks, decidedById: req.user.id, decidedAt: new Date() },
      select: approvalSelect,
    })
    await APPLY_DECISION[approval.entityType]?.(tx, approval, decision)
    await audit(req, {
      projectId: approval.projectId,
      action: `approval_${decision}`,
      entityType: approval.entityType,
      entityId: approval.entityId,
      summary: `${approval.title} ${decision}`,
      metadata: { approvalId: id, remarks },
    }, tx)
    if (approval.requestedById && approval.requestedById !== req.user.id) {
      await tx.notification.create({
        data: {
          userId: approval.requestedById,
          projectId: approval.projectId,
          type: `approval_${decision}`,
          title: `Your request was ${decision}`,
          body: approval.title,
          entityType: approval.entityType,
          entityId: approval.entityId,
        },
      })
    }
    return updated
  })
}
