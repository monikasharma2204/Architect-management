import { Router } from 'express'
import { ok } from '../../lib/respond.js'
import { validate } from '../../middleware/validate.js'
import { connectionParams, connectStorageSchema, disconnectStorageSchema, oauthCallbackQuery, projectParams, updateConnectionSchema } from './drawings.schema.js'
import * as storageService from './storage.service.js'

/** Project Google Drive connection (signed-in routes; permission checks are in the service). */
export const storageRoutes = Router()

storageRoutes.get('/projects/:projectId/storage', validate({ params: projectParams }), async (req, res) =>
  ok(res, await storageService.getStatus(req, req.valid.params.projectId)),
)

storageRoutes.post('/projects/:projectId/storage/google/connect', validate({ params: projectParams, body: connectStorageSchema }), async (req, res) =>
  ok(res, await storageService.startConnect(req, req.valid.params.projectId, req.valid.body)),
)

const connectionPath = '/projects/:projectId/storage/connections/:connectionId'

storageRoutes.post(`${connectionPath}/check`, validate({ params: connectionParams }), async (req, res) =>
  ok(res, await storageService.checkConnection(req, req.valid.params.projectId, req.valid.params.connectionId)),
)

storageRoutes.post(`${connectionPath}/primary`, validate({ params: connectionParams }), async (req, res) =>
  ok(res, await storageService.setPrimary(req, req.valid.params.projectId, req.valid.params.connectionId)),
)

storageRoutes.patch(connectionPath, validate({ params: connectionParams, body: updateConnectionSchema }), async (req, res) =>
  ok(res, await storageService.setAcceptsUploads(req, req.valid.params.projectId, req.valid.params.connectionId, req.valid.body.acceptsUploads)),
)

storageRoutes.delete(connectionPath, validate({ params: connectionParams, body: disconnectStorageSchema }), async (req, res) =>
  ok(res, await storageService.disconnect(req, req.valid.params.projectId, req.valid.params.connectionId, req.valid.body)),
)

/** Google's redirect back. Public: the one-time state is the proof (see storage.service.js). */
export const storageCallbackRoutes = Router()

storageCallbackRoutes.get('/google/callback', async (req, res) => {
  const parsed = oauthCallbackQuery.safeParse(req.query ?? {})
  const target = await storageService.handleCallback(parsed.success ? parsed.data : {}, req.ip)
  res.set('Cache-Control', 'no-store').set('Referrer-Policy', 'no-referrer').redirect(303, target)
})
