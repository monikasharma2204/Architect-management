import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

export const REFRESH_COOKIE = 'ac_refresh'

export const signAccessToken = (user) =>
  jwt.sign({ sub: user.id, ver: user.tokenVersion }, env.JWT_ACCESS_SECRET, { expiresIn: env.JWT_ACCESS_TTL })

export const signRefreshToken = (user) =>
  jwt.sign({ sub: user.id, ver: user.tokenVersion }, env.JWT_REFRESH_SECRET, { expiresIn: env.JWT_REFRESH_TTL })

export const verifyAccessToken = (token) => jwt.verify(token, env.JWT_ACCESS_SECRET)
export const verifyRefreshToken = (token) => jwt.verify(token, env.JWT_REFRESH_SECRET)

export const refreshCookieOptions = {
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.isProduction ? 'strict' : 'lax',
  path: '/api/v1/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
}
