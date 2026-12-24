import { z } from 'zod'
import { PORTAL_KEYS } from '../../config/portals.js'
import { passwordSchema } from '../../lib/password.js'

/** Sign in with an e-mail address, username or mobile number, plus the password. */
export const loginSchema = z
  .object({
    identifier: z.string().trim().min(1).max(160).optional(),
    email: z.string().trim().max(160).optional(), // older clients send "email"
    password: z.string().min(1).max(128),
    portal: z.enum(PORTAL_KEYS).optional(), // the login page used; the account must belong to it
  })
  .transform(({ identifier, email, password, portal }) => ({
    identifier: (identifier ?? email ?? '').toLowerCase(),
    password,
    portal,
  }))
  .refine((value) => value.identifier.length > 0, { message: 'Enter your e-mail, username or mobile number', path: ['identifier'] })

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: passwordSchema,
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: 'The new password must be different from the current one',
    path: ['newPassword'],
  })
