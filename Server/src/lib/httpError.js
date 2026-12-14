export class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export const badRequest = (message = 'Invalid request', details) => new HttpError(400, 'BAD_REQUEST', message, details)
export const unauthorized = (message = 'Please sign in') => new HttpError(401, 'UNAUTHORIZED', message)
export const forbidden = (message = 'You do not have permission to do this') => new HttpError(403, 'FORBIDDEN', message)
export const notFound = (message = 'Not found') => new HttpError(404, 'NOT_FOUND', message)
export const conflict = (message = 'Already exists') => new HttpError(409, 'CONFLICT', message)
