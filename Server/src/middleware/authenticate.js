import { prisma } from '../config/db.js'
import { HttpError, unauthorized } from '../lib/httpError.js'
import { verifyAccessToken } from '../lib/tokens.js'

/** Requires a valid "Authorization: Bearer <access token>" and loads req.user. */
export async function authenticate(req, _res, next) {
  const header = req.get('authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) throw unauthorized()

  let payload
  try {
    payload = verifyAccessToken(token)
  } catch {
    throw unauthorized('Your session has expired. Please sign in again.')
  }

  const user = await prisma.user.findFirst({
    where: { id: payload.sub, deletedAt: null, status: 'active' },
    select: { id: true, name: true, email: true, avatarUrl: true, tokenVersion: true, mustChangePassword: true },
  })
  if (!user || user.tokenVersion !== payload.ver) throw unauthorized()

  req.user = user
  req.portal = payload.portal
  next()
}

/**
 * Users signed in with a temporary password may only load their session, change the password
 * and sign out until they have set their own password.
 */
export function requirePasswordCurrent(req, _res, next) {
  if (req.user.mustChangePassword) {
    throw new HttpError(403, 'PASSWORD_CHANGE_REQUIRED', 'Please set a new password before continuing.')
  }
  next()
}
