import express, { Router } from 'express'
import { ok } from '../../lib/respond.js'
import { validate } from '../../middleware/validate.js'
import { archiveQuery, documentsQuery, projectParams, registerQuery, startUploadSchema, uploadIdParams } from './drawings.schema.js'
import { drawingStats, listArchive, listDocuments, listDrawings } from './register.service.js'
import * as uploads from './uploads.service.js'

/** Drawing register and resumable uploads. Permission checks are in the services (policy file). */
export const uploadsRoutes = Router()

uploadsRoutes.get('/projects/:projectId/drawings', validate({ params: projectParams, query: registerQuery }), async (req, res) => {
  const { data, meta } = await listDrawings(req, req.valid.params.projectId, req.valid.query)
  ok(res, data, meta)
})

uploadsRoutes.get('/projects/:projectId/drawings/stats', validate({ params: projectParams }), async (req, res) =>
  ok(res, await drawingStats(req, req.valid.params.projectId)),
)

// Archived records, or records in the Trash (?status=deleted).
uploadsRoutes.get('/projects/:projectId/drawings/archive', validate({ params: projectParams, query: archiveQuery }), async (req, res) => {
  const { data, meta } = await listArchive(req, req.valid.params.projectId, req.valid.query)
  ok(res, data, meta)
})

// Other project documents.
uploadsRoutes.get('/projects/:projectId/documents', validate({ params: projectParams, query: documentsQuery }), async (req, res) => {
  const { data, meta } = await listDocuments(req, req.valid.params.projectId, req.valid.query)
  ok(res, data, meta)
})

uploadsRoutes.get('/projects/:projectId/uploads', validate({ params: projectParams }), async (req, res) =>
  ok(res, await uploads.listMyUploads(req, req.valid.params.projectId)),
)

uploadsRoutes.post('/projects/:projectId/uploads', validate({ params: projectParams, body: startUploadSchema }), async (req, res) =>
  ok(res, await uploads.startUpload(req, req.valid.params.projectId, req.valid.body)),
)

// Raw bytes of one chunk (application/octet-stream), never parsed as JSON.
const rawChunk = express.raw({ type: () => true, limit: uploads.CHUNK_SIZE + 1024 })

uploadsRoutes.put('/uploads/:uploadId', validate({ params: uploadIdParams }), rawChunk, async (req, res) =>
  ok(res, await uploads.putChunk(req, req.valid.params.uploadId, req.get('content-range'), Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0))),
)

uploadsRoutes.get('/uploads/:uploadId', validate({ params: uploadIdParams }), async (req, res) => ok(res, await uploads.getUpload(req, req.valid.params.uploadId)))

uploadsRoutes.post('/uploads/:uploadId/complete', validate({ params: uploadIdParams }), async (req, res) =>
  ok(res, await uploads.completeUpload(req, req.valid.params.uploadId)),
)

uploadsRoutes.delete('/uploads/:uploadId', validate({ params: uploadIdParams }), async (req, res) =>
  ok(res, await uploads.cancelUpload(req, req.valid.params.uploadId)),
)
