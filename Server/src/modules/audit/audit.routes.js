import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../config/db.js'
import { pageMeta, paginationSchema, toPrismaPage } from '../../lib/pagination.js'
import { ok } from '../../lib/respond.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'

/**
 * Full audit trail (every activity_logs row, including sign-ins and user/role changes that
 * belong to no project). Needs the global "audit.view" permission.
 */
export const auditRoutes = Router()

const query = paginationSchema.extend({
  search: z.string().trim().max(120).optional(),
  actorId: z.uuid().optional(),
  projectId: z.uuid().optional(),
  moduleKey: z.string().trim().max(40).optional(),
  action: z.string().trim().max(60).optional(),
  entityType: z.string().trim().max(40).optional(),
  entityId: z.uuid().optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
})

auditRoutes.get('/', authorize('audit.view'), validate({ query }), async (req, res) => {
  const { search, actorId, projectId, moduleKey, action, entityType, entityId, from, to, ...page } = req.valid.query
  const createdAt = {
    ...(from ? { gte: new Date(`${from}T00:00:00`) } : {}),
    ...(to ? { lt: new Date(new Date(`${to}T00:00:00`).getTime() + 86400000) } : {}),
  }
  const where = {
    ...(actorId ? { actorId } : {}),
    ...(projectId ? { projectId } : {}),
    ...(moduleKey ? { module: { key: moduleKey } } : {}),
    ...(action ? { action } : {}),
    ...(entityType ? { entityType } : {}),
    ...(entityId ? { entityId } : {}),
    ...(from || to ? { createdAt } : {}),
    ...(search
      ? { OR: [{ summary: { contains: search, mode: 'insensitive' } }, { actor: { name: { contains: search, mode: 'insensitive' } } }] }
      : {}),
  }
  const [rows, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      ...toPrismaPage(page),
      select: {
        id: true,
        action: true,
        summary: true,
        entityType: true,
        entityId: true,
        metadata: true,
        ipAddress: true,
        createdAt: true,
        actor: { select: { id: true, name: true, email: true } },
        project: { select: { id: true, code: true, name: true } },
        module: { select: { key: true, name: true } },
      },
    }),
    prisma.activityLog.count({ where }),
  ])
  ok(res, rows, pageMeta(page, total))
})
