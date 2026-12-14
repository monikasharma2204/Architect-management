import { Router } from 'express'
import { z } from 'zod'
import { ok } from '../../lib/respond.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import * as service from './dashboard.service.js'

/**
 * One endpoint per dashboard widget: GET /dashboard/<widget>?projectId=<uuid>
 * Each needs dashboard.view; the service then limits the data to projects where the user
 * holds the permission behind it, so a user with access on only some projects sees only those.
 */
export const dashboardRoutes = Router()

const query = validate({ query: z.object({ projectId: z.uuid().optional() }) })

const WIDGETS = {
  stats: service.getStats,
  progress: service.getProgress,
  'project-status': service.getProjectStatus,
  'pending-approvals': service.getPendingApprovals,
  'pending-actions': service.getPendingActions,
  today: service.getTodaysActivities,
  alerts: service.getAlerts,
  'overdue-tasks': service.getOverdueTasks,
  'open-issues': service.getOpenIssues,
}

dashboardRoutes.use(authorize('dashboard.view', { project: true, anyProject: true }))

for (const [path, handler] of Object.entries(WIDGETS)) {
  dashboardRoutes.get(`/${path}`, query, async (req, res) => ok(res, await handler(req, req.valid.query.projectId)))
}
