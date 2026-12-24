import { Router } from 'express'
import { ok } from '../../lib/respond.js'
import { forbidden } from '../../lib/httpError.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import { drawingContext } from './drawings.access.js'
import { documentActions, P } from './drawings.policy.js'
import {
  archiveSchema,
  createDisciplineSchema,
  disciplineParams,
  documentParams,
  folderParams,
  folderSchema,
  memberDrawingAccessSchema,
  memberParams,
  moveToFolderSchema,
  projectParams,
  trashSchema,
  updateDisciplineSchema,
} from './drawings.schema.js'
import { getDrawing } from './detail.service.js'
import * as disciplines from './disciplines.service.js'
import * as folders from './folders.service.js'
import * as lifecycle from './lifecycle.service.js'
import * as settings from './settings.service.js'

/**
 * Drawings & Documents API. Every route checks permissions on the Server; the policy file
 * (drawings.policy.js) decides document- and revision-level access.
 */
export const drawingsRoutes = Router()

const anyDrawingAccess = authorize([P.view, P.documentsView, P.settings], { anyProject: true })

// Lists and limits for forms and filters (disciplines, designations, statuses, upload limit).
drawingsRoutes.get('/drawing-settings', anyDrawingAccess, async (_req, res) => ok(res, await settings.getDrawingSettings()))

// The company-wide discipline list.
drawingsRoutes.post('/disciplines', authorize(P.settings), validate({ body: createDisciplineSchema }), async (req, res) =>
  ok(res, await disciplines.createDiscipline(req, req.valid.body)),
)
drawingsRoutes.patch('/disciplines/:disciplineId', authorize(P.settings), validate({ params: disciplineParams, body: updateDisciplineSchema }), async (req, res) =>
  ok(res, await disciplines.updateDiscipline(req, req.valid.params.disciplineId, req.valid.body)),
)

// Folders that sort a project's drawings and documents (permission checks are in the service).
drawingsRoutes.get('/projects/:projectId/drawing-folders', validate({ params: projectParams }), async (req, res) =>
  ok(res, await folders.listFolders(req, req.valid.params.projectId)),
)
drawingsRoutes.post('/projects/:projectId/drawing-folders', validate({ params: projectParams, body: folderSchema }), async (req, res) =>
  ok(res, await folders.createFolder(req, req.valid.params.projectId, req.valid.body)),
)
drawingsRoutes.patch('/drawing-folders/:folderId', validate({ params: folderParams, body: folderSchema }), async (req, res) =>
  ok(res, await folders.renameFolder(req, req.valid.params.folderId, req.valid.body)),
)
drawingsRoutes.delete('/drawing-folders/:folderId', validate({ params: folderParams }), async (req, res) =>
  ok(res, await folders.deleteFolder(req, req.valid.params.folderId)),
)
drawingsRoutes.put('/drawings/:documentId/folder', validate({ params: documentParams, body: moveToFolderSchema }), async (req, res) =>
  ok(res, await folders.moveToFolder(req, req.valid.params.documentId, req.valid.body)),
)

// What the signed-in user may do on a project's drawings, for the UI.
drawingsRoutes.get('/projects/:projectId/drawings/access', validate({ params: projectParams }), async (req, res) => {
  const ctx = await drawingContext(req, req.valid.params.projectId)
  if (![P.view, P.documentsView].some((key) => ctx.permissions.has(key))) throw forbidden()
  const keys = [...ctx.permissions].filter((key) => key.startsWith('drawings.')).sort()
  ok(res, {
    permissions: keys,
    allDisciplines: ctx.allDisciplines,
    disciplineIds: [...ctx.disciplineIds],
    actions: documentActions(ctx, { status: 'active', kind: 'drawing', disciplineId: null }),
  })
})

// A member's discipline access and consultant designation.
drawingsRoutes.get(
  '/projects/:projectId/members/:memberId/drawing-access',
  authorize('projects.view', { project: true }),
  validate({ params: memberParams }),
  async (req, res) => ok(res, await settings.getMemberDrawingAccess(req.valid.params.projectId, req.valid.params.memberId)),
)

drawingsRoutes.put(
  '/projects/:projectId/members/:memberId/drawing-access',
  authorize('projects.manage_members', { project: true }),
  validate({ params: memberParams, body: memberDrawingAccessSchema }),
  async (req, res) =>
    ok(res, await settings.setMemberDrawingAccess(req, req.valid.params.projectId, req.valid.params.memberId, req.valid.body)),
)

// One drawing's page: details, current GFC, versions, review comments and activity.
drawingsRoutes.get('/drawings/:documentId', validate({ params: documentParams }), async (req, res) => ok(res, await getDrawing(req, req.valid.params.documentId)))

// Archive, restore, Move to Trash (files to the project's Drive Trash) and recover.
drawingsRoutes.post('/drawings/:documentId/archive', validate({ params: documentParams, body: archiveSchema }), async (req, res) =>
  ok(res, await lifecycle.archiveDocument(req, req.valid.params.documentId, req.valid.body)),
)
drawingsRoutes.post('/drawings/:documentId/restore', validate({ params: documentParams }), async (req, res) =>
  ok(res, await lifecycle.restoreDocument(req, req.valid.params.documentId)),
)
drawingsRoutes.post('/drawings/:documentId/trash', validate({ params: documentParams, body: trashSchema }), async (req, res) =>
  ok(res, await lifecycle.trashDocument(req, req.valid.params.documentId, req.valid.body)),
)
drawingsRoutes.post('/drawings/:documentId/recover', validate({ params: documentParams }), async (req, res) =>
  ok(res, await lifecycle.recoverDocument(req, req.valid.params.documentId)),
)
