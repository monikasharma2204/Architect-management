import { Router } from 'express'
import { ok } from '../../lib/respond.js'
import { validate } from '../../middleware/validate.js'
import { fileTokenParams, revisionParams, ticketSchema } from './drawings.schema.js'
import { createTicket, streamFile } from './files.service.js'

/** Signed in: ask for a one-minute, single-use file address. */
export const fileTicketRoutes = Router()
fileTicketRoutes.post('/revisions/:revisionId/file-ticket', validate({ params: revisionParams, body: ticketSchema }), async (req, res) =>
  ok(res, await createTicket(req, req.valid.params.revisionId, req.valid.body)),
)

/** Public address opened in a new tab; the ticket is the proof (see files.service.js). */
export const fileRoutes = Router()
fileRoutes.get('/:token', async (req, res) => {
  const parsed = fileTokenParams.safeParse(req.params)
  if (!parsed.success) return res.status(404).end()
  return streamFile(parsed.data.token, res, req.ip)
})
