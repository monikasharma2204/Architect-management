import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

export const REFRESH_COOKIE = 'ac_refresh'

/** `portal` is the login portal chosen at sign-in; the Server checks it again on every session load. */
export const signAccessToken = (user, portal) =>
  jwt.sign({ sub: user.id, ver: user.tokenVersion, portal }, env.JWT_ACCESS_SECRET, { expiresIn: env.JWT_ACCESS_TTL })

export const signRefreshToken = (user, portal) =>
  jwt.sign({ sub: user.id, ver: user.tokenVersion, portal }, env.JWT_REFRESH_SECRET, { expiresIn: env.JWT_REFRESH_TTL })

export const verifyAccessToken = (token) => jwt.verify(token, env.JWT_ACCESS_SECRET)
export const verifyRefreshToken = (token) => jwt.verify(token, env.JWT_REFRESH_SECRET)

export const refreshCookieOptions = {
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.isProduction ? 'strict' : 'lax',
  path: '/api/v1/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
}
