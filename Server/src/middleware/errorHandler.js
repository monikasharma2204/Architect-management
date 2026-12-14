import { Prisma } from '@prisma/client'
import { ZodError } from 'zod'
import { env } from '../config/env.js'
import { HttpError } from '../lib/httpError.js'

/** Plain-language messages for zod's built-in checks; custom messages from the schemas are kept. */
function friendlyMessage(issue) {
  const generic = /^(Too small|Too big|Invalid input|Invalid email|Invalid UUID|Invalid ISO|Invalid option)/.test(issue.message)
  if (!generic) return issue.message
  switch (issue.code) {
    case 'invalid_type':
      return issue.input === undefined ? 'This field is required' : 'This value has the wrong type'
    case 'too_small':
      return issue.origin === 'string' ? `Enter at least ${issue.minimum} characters` : `Must be at least ${issue.minimum}`
    case 'too_big':
      return issue.origin === 'string' ? `Use at most ${issue.maximum} characters` : `Must be at most ${issue.maximum}`
    case 'invalid_format':
      if (issue.format === 'email') return 'Enter a valid e-mail address'
      if (issue.format === 'date') return 'Enter a valid date'
      return 'This value is not in the right format'
    case 'invalid_value':
      return 'Choose one of the allowed options'
    default:
      return issue.message
  }
}

const send = (res, status, code, message, details) =>
  res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } })

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError) return send(res, err.status, err.code, err.message, err.details)

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({ path: issue.path.join('.'), message: friendlyMessage(issue) }))
    return send(res, 400, 'VALIDATION_ERROR', 'Some fields are invalid', details)
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return send(res, 409, 'CONFLICT', 'A record with these details already exists')
    if (err.code === 'P2025') return send(res, 404, 'NOT_FOUND', 'Record not found')
    if (err.code === 'P2003') return send(res, 400, 'BAD_REFERENCE', 'A linked record does not exist')
  }

  if (err.type === 'entity.parse.failed') return send(res, 400, 'BAD_JSON', 'Request body is not valid JSON')
  if (err.type === 'entity.too.large') return send(res, 413, 'TOO_LARGE', 'The upload is too large')

  console.error(`[${req.method} ${req.originalUrl}]`, err)
  return send(res, 500, 'INTERNAL_ERROR', env.isProduction ? 'Something went wrong' : err.message)
}

export const notFoundHandler = (req, res) =>
  send(res, 404, 'NOT_FOUND', `No route for ${req.method} ${req.originalUrl}`)
