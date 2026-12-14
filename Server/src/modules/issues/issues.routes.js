import { Router } from 'express'
import { created, ok } from '../../lib/respond.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import { createIssueSchema, issueParams, listIssuesQuery, projectParams, updateIssueSchema } from './issues.schema.js'
import * as service from './issues.service.js'

export const issuesRoutes = Router()

issuesRoutes.get(
  '/projects/:projectId/issues',
  authorize('issues.view', { project: true }),
  validate({ params: projectParams, query: listIssuesQuery }),
  async (req, res) => {
    const { data, meta } = await service.listIssues(req.valid.params.projectId, req.valid.query)
    ok(res, data, meta)
  },
)

issuesRoutes.post(
  '/projects/:projectId/issues',
  authorize('issues.create', { project: true }),
  validate({ params: projectParams, body: createIssueSchema }),
  async (req, res) => created(res, await service.createIssue(req, req.valid.params.projectId, req.valid.body)),
)

issuesRoutes.patch('/issues/:id', validate({ params: issueParams, body: updateIssueSchema }), async (req, res) =>
  ok(res, await service.updateIssue(req, req.valid.params.id, req.valid.body)),
)
