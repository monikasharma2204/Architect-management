import { Router } from 'express'
import { z } from 'zod'
import { ok } from '../../lib/respond.js'
import { validate } from '../../middleware/validate.js'
import { listActivity } from './activity.service.js'

/** Activity is limited inside the service to projects where the user holds activity.view. */
export const activityRoutes = Router()

const query = z.object({
  projectId: z.uuid().optional(),
  since: z.iso.datetime().transform((value) => new Date(value)).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

activityRoutes.get('/', validate({ query }), async (req, res) =>
  ok(res, await listActivity(req, req.valid.query)),
)
