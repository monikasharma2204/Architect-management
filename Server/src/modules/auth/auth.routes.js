import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { env } from '../../config/env.js'
import { authenticate } from '../../middleware/authenticate.js'
import { validate } from '../../middleware/validate.js'
import * as controller from './auth.controller.js'
import { changePasswordSchema, loginSchema } from './auth.schema.js'

// Per-IP limit on sign-in attempts, on top of the per-account lock in auth.service.js.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.LOGIN_RATE_LIMIT,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({ error: { code: 'TOO_MANY_REQUESTS', message: 'Too many sign-in attempts. Please wait a few minutes.' } }),
})

export const authRoutes = Router()
authRoutes.post('/login', loginLimiter, validate({ body: loginSchema }), controller.login)
authRoutes.post('/refresh', controller.refresh)
authRoutes.post('/logout', authenticate, controller.logout)
authRoutes.post('/change-password', authenticate, validate({ body: changePasswordSchema }), controller.changePassword)

export const meRoutes = Router()
meRoutes.get('/', controller.me)
