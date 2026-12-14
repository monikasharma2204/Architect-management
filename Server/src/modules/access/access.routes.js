import { Router } from 'express'
import { prisma } from '../../config/db.js'
import { ok } from '../../lib/respond.js'
import { authorize } from '../../middleware/authorize.js'

/** Catalogue of modules and their permissions, used by the role editor. */
export const accessRoutes = Router()

accessRoutes.get('/', authorize('roles.view'), async (_req, res) => {
  const modules = await prisma.appModule.findMany({
    orderBy: { sortOrder: 'asc' },
    select: {
      id: true,
      key: true,
      name: true,
      description: true,
      isEnabled: true,
      permissions: { select: { id: true, key: true, action: true, description: true }, orderBy: { key: 'asc' } },
    },
  })
  ok(res, modules)
})
