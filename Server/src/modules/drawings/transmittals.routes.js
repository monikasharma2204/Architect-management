import { Router } from 'express'
import { ok } from '../../lib/respond.js'
import { validate } from '../../middleware/validate.js'
import { cancelTransmittalSchema, createTransmittalSchema, projectParams, transmittalParams, transmittalsQuery } from './drawings.schema.js'
import * as transmittals from './transmittals.service.js'

/** Drawing transmittals. Permission checks are in the service. */
export const transmittalRoutes = Router()

transmittalRoutes.get('/projects/:projectId/transmittals', validate({ params: projectParams, query: transmittalsQuery }), async (req, res) => {
  const { data, meta } = await transmittals.listTransmittals(req, req.valid.params.projectId, req.valid.query)
  ok(res, data, meta)
})
transmittalRoutes.post('/projects/:projectId/transmittals', validate({ params: projectParams, body: createTransmittalSchema }), async (req, res) =>
  ok(res, await transmittals.createTransmittal(req, req.valid.params.projectId, req.valid.body)),
)
transmittalRoutes.get('/transmittals/:transmittalId', validate({ params: transmittalParams }), async (req, res) =>
  ok(res, await transmittals.getTransmittal(req, req.valid.params.transmittalId)),
)
transmittalRoutes.post('/transmittals/:transmittalId/issue', validate({ params: transmittalParams }), async (req, res) =>
  ok(res, await transmittals.issueTransmittal(req, req.valid.params.transmittalId)),
)
transmittalRoutes.post('/transmittals/:transmittalId/cancel', validate({ params: transmittalParams, body: cancelTransmittalSchema }), async (req, res) =>
  ok(res, await transmittals.cancelTransmittal(req, req.valid.params.transmittalId, req.valid.body)),
)
transmittalRoutes.post('/transmittals/:transmittalId/acknowledge', validate({ params: transmittalParams }), async (req, res) =>
  ok(res, await transmittals.acknowledgeTransmittal(req, req.valid.params.transmittalId)),
)
