import { noContent, ok } from '../../lib/respond.js'
import { REFRESH_COOKIE, refreshCookieOptions } from '../../lib/tokens.js'
import * as service from './auth.service.js'

const sendTokens = (res, { accessToken, refreshToken }) => {
  res.cookie(REFRESH_COOKIE, refreshToken, refreshCookieOptions)
  ok(res, { accessToken })
}

export async function login(req, res) {
  sendTokens(res, await service.login(req.valid.body, req.ip))
}

export async function refresh(req, res) {
  sendTokens(res, await service.refresh(req.cookies?.[REFRESH_COOKIE]))
}

export async function logout(req, res) {
  await service.logoutEverywhere(req)
  res.clearCookie(REFRESH_COOKIE, { ...refreshCookieOptions, maxAge: undefined })
  noContent(res)
}

export async function changePassword(req, res) {
  sendTokens(res, await service.changePassword(req, req.valid.body))
}

export async function me(req, res) {
  ok(res, await service.getSession(req))
}
