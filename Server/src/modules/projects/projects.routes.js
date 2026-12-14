import express, { Router } from 'express'
import { COVER_MAX_BYTES } from '../../config/projects.js'
import { created, noContent, ok } from '../../lib/respond.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import {
  addMemberSchema,
  archiveSchema,
  createProjectSchema,
  deleteProjectSchema,
  listProjectsQuery,
  memberOverridesSchema,
  memberParams,
  projectParams,
  updateMemberSchema,
  updateProjectSchema,
} from './projects.schema.js'
import * as service from './projects.service.js'

export const projectsRoutes = Router()
const onProject = { project: true }

projectsRoutes.get('/', authorize('projects.view', { anyProject: true }), validate({ query: listProjectsQuery }), async (req, res) => {
  const { data, meta } = await service.listProjects(req, req.valid.query)
  ok(res, data, meta)
})

projectsRoutes.get('/summary', authorize('projects.view', { anyProject: true }), async (req, res) => ok(res, await service.getSummary(req)))

projectsRoutes.post('/', authorize('projects.create'), validate({ body: createProjectSchema }), async (req, res) =>
  created(res, await service.createProject(req, req.valid.body)),
)

projectsRoutes.get('/:projectId', authorize('projects.view', onProject), validate({ params: projectParams }), async (req, res) =>
  ok(res, await service.getProject(req, req.valid.params.projectId)),
)

projectsRoutes.patch(
  '/:projectId',
  authorize('projects.edit', onProject),
  validate({ params: projectParams, body: updateProjectSchema }),
  async (req, res) => ok(res, await service.updateProject(req, req.valid.params.projectId, req.valid.body)),
)

// Delete: the project disappears for everyone. Its records stay in the database (soft delete).
projectsRoutes.delete(
  '/:projectId',
  authorize('projects.delete', onProject),
  validate({ params: projectParams, body: deleteProjectSchema }),
  async (req, res) => {
    await service.deleteProject(req, req.valid.params.projectId, req.valid.body.confirmCode)
    noContent(res)
  },
)

projectsRoutes.post(
  '/:projectId/archive',
  authorize('projects.archive', onProject),
  validate({ params: projectParams, body: archiveSchema }),
  async (req, res) => ok(res, await service.setArchived(req, req.valid.params.projectId, true, req.valid.body.reason)),
)

projectsRoutes.post(
  '/:projectId/restore',
  authorize('projects.archive', onProject),
  validate({ params: projectParams }),
  async (req, res) => ok(res, await service.setArchived(req, req.valid.params.projectId, false)),
)

// Cover image (raw image body, stored in PostgreSQL)
projectsRoutes.get('/:projectId/cover', authorize('projects.view', onProject), validate({ params: projectParams }), async (req, res) => {
  const cover = await service.getCover(req, req.valid.params.projectId)
  res.set({ 'Content-Type': cover.mimeType, 'Content-Length': cover.size, 'Cache-Control': 'private, max-age=86400' })
  res.send(Buffer.from(cover.data))
})

projectsRoutes.put(
  '/:projectId/cover',
  authorize('projects.edit', onProject),
  express.raw({ type: 'image/*', limit: COVER_MAX_BYTES }),
  validate({ params: projectParams }),
  async (req, res) => ok(res, await service.setCover(req, req.valid.params.projectId, req.get('content-type')?.split(';')[0], req.body)),
)

projectsRoutes.delete('/:projectId/cover', authorize('projects.edit', onProject), validate({ params: projectParams }), async (req, res) =>
  ok(res, await service.removeCover(req, req.valid.params.projectId)),
)

// Members
projectsRoutes.get('/:projectId/members', authorize('projects.view', onProject), validate({ params: projectParams }), async (req, res) =>
  ok(res, await service.listMembers(req, req.valid.params.projectId)),
)

projectsRoutes.post(
  '/:projectId/members',
  authorize('projects.manage_members', onProject),
  validate({ params: projectParams, body: addMemberSchema }),
  async (req, res) => created(res, await service.addMember(req, req.valid.params.projectId, req.valid.body)),
)

projectsRoutes.patch(
  '/:projectId/members/:memberId',
  authorize('projects.manage_members', onProject),
  validate({ params: memberParams, body: updateMemberSchema }),
  async (req, res) => ok(res, await service.updateMember(req, req.valid.params.projectId, req.valid.params.memberId, req.valid.body)),
)

projectsRoutes.delete(
  '/:projectId/members/:memberId',
  authorize('projects.manage_members', onProject),
  validate({ params: memberParams }),
  async (req, res) => {
    await service.removeMember(req, req.valid.params.projectId, req.valid.params.memberId)
    noContent(res)
  },
)

projectsRoutes.put(
  '/:projectId/members/:memberId/permissions',
  authorize('projects.manage_members', onProject),
  validate({ params: memberParams, body: memberOverridesSchema }),
  async (req, res) =>
    ok(res, await service.setMemberOverrides(req, req.valid.params.projectId, req.valid.params.memberId, req.valid.body.overrides)),
)
