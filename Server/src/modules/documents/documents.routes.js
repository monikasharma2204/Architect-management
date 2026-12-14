import { Router } from 'express'
import { created, ok } from '../../lib/respond.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import { createDocumentSchema, documentAccessSchema, documentParams, listDocumentsQuery, projectParams, revisionSchema } from './documents.schema.js'
import * as service from './documents.service.js'

/**
 * Documents store metadata only; the files live in Google Drive.
 * Until the Drive upload endpoint exists, clients send the Drive file id they already have.
 */
export const documentsRoutes = Router()

documentsRoutes.get(
  '/projects/:projectId/documents',
  authorize('drawings.view', { project: true }),
  validate({ params: projectParams, query: listDocumentsQuery }),
  async (req, res) => {
    const { data, meta } = await service.listDocuments(req, req.valid.params.projectId, req.valid.query)
    ok(res, data, meta)
  },
)

documentsRoutes.post(
  '/projects/:projectId/documents',
  authorize('drawings.upload', { project: true }),
  validate({ params: projectParams, body: createDocumentSchema }),
  async (req, res) => created(res, await service.createDocument(req, req.valid.params.projectId, req.valid.body)),
)

documentsRoutes.get('/documents/:id', validate({ params: documentParams }), async (req, res) =>
  ok(res, await service.getDocument(req, req.valid.params.id)),
)

documentsRoutes.get('/documents/:id/revisions', validate({ params: documentParams }), async (req, res) =>
  ok(res, await service.listRevisions(req, req.valid.params.id)),
)

documentsRoutes.post('/documents/:id/revisions', validate({ params: documentParams, body: revisionSchema }), async (req, res) =>
  created(res, await service.createRevision(req, req.valid.params.id, req.valid.body)),
)

// Document-level access (checked inside the service against the document's project)
documentsRoutes.get('/documents/:id/access', validate({ params: documentParams }), async (req, res) =>
  ok(res, await service.getDocumentAccess(req, req.valid.params.id)),
)

documentsRoutes.put('/documents/:id/access', validate({ params: documentParams, body: documentAccessSchema }), async (req, res) =>
  ok(res, await service.setDocumentAccess(req, req.valid.params.id, req.valid.body)),
)
