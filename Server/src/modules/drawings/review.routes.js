import { Router } from 'express'
import { ok } from '../../lib/respond.js'
import { validate } from '../../middleware/validate.js'
import { approveSchema, projectParams, rejectSchema, revisionParams } from './drawings.schema.js'
import * as review from './review.service.js'

/** Review queue, My Submissions and decisions. Permission checks are in the service (policy file). */
export const reviewRoutes = Router()

reviewRoutes.get('/projects/:projectId/drawings/review', validate({ params: projectParams }), async (req, res) =>
  ok(res, await review.reviewQueue(req, req.valid.params.projectId)),
)
reviewRoutes.get('/projects/:projectId/drawings/mine', validate({ params: projectParams }), async (req, res) =>
  ok(res, await review.mySubmissions(req, req.valid.params.projectId)),
)
reviewRoutes.get('/revisions/:revisionId/comments', validate({ params: revisionParams }), async (req, res) =>
  ok(res, await review.revisionComments(req, req.valid.params.revisionId)),
)
reviewRoutes.post('/revisions/:revisionId/approve', validate({ params: revisionParams, body: approveSchema }), async (req, res) =>
  ok(res, await review.approve(req, req.valid.params.revisionId, req.valid.body)),
)
reviewRoutes.post('/revisions/:revisionId/reject', validate({ params: revisionParams, body: rejectSchema }), async (req, res) =>
  ok(res, await review.reject(req, req.valid.params.revisionId, req.valid.body)),
)
reviewRoutes.post('/revisions/:revisionId/withdraw', validate({ params: revisionParams }), async (req, res) =>
  ok(res, await review.withdraw(req, req.valid.params.revisionId)),
)
