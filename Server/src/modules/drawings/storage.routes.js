import { Router } from 'express'
import { ok } from '../../lib/respond.js'
import { validate } from '../../middleware/validate.js'
import { disconnectStorageSchema, oauthCallbackQuery, projectParams } from './drawings.schema.js'
import * as storageService from './storage.service.js'

/** Project Google Drive connection (signed-in routes; Principal Admin checks are in the service). */
export const storageRoutes = Router()

storageRoutes.get('/projects/:projectId/storage', validate({ params: projectParams }), async (req, res) =>
  ok(res, await storageService.getStatus(req, req.valid.params.projectId)),
)

storageRoutes.post('/projects/:projectId/storage/google/connect', validate({ params: projectParams }), async (req, res) =>
  ok(res, await storageService.startConnect(req, req.valid.params.projectId)),
)

storageRoutes.post('/projects/:projectId/storage/check', validate({ params: projectParams }), async (req, res) =>
  ok(res, await storageService.checkConnection(req, req.valid.params.projectId)),
)

storageRoutes.delete('/projects/:projectId/storage', validate({ params: projectParams, body: disconnectStorageSchema }), async (req, res) =>
  ok(res, await storageService.disconnect(req, req.valid.params.projectId, req.valid.body)),
)

/** Google's redirect back. Public: the one-time state is the proof (see storage.service.js). */
export const storageCallbackRoutes = Router()

storageCallbackRoutes.get('/google/callback', async (req, res) => {
  const parsed = oauthCallbackQuery.safeParse(req.query ?? {})
  const target = await storageService.handleCallback(parsed.success ? parsed.data : {}, req.ip)
  res.set('Cache-Control', 'no-store').set('Referrer-Policy', 'no-referrer').redirect(303, target)
})
