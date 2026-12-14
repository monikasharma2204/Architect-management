import { Router } from 'express'
import { ok } from '../../lib/respond.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import { approvalParams, decisionSchema, listApprovalsQuery } from './approvals.schema.js'
import * as service from './approvals.service.js'

export const approvalsRoutes = Router()

approvalsRoutes.get('/', authorize('approvals.view', { anyProject: true }), validate({ query: listApprovalsQuery }), async (req, res) => {
  const { data, meta } = await service.listApprovals(req, req.valid.query)
  ok(res, data, meta)
})

// The permission depends on the kind of item, so it is checked inside the service.
approvalsRoutes.post('/:id/decision', validate({ params: approvalParams, body: decisionSchema }), async (req, res) =>
  ok(res, await service.decide(req, req.valid.params.id, req.valid.body)),
)
