import { z } from 'zod'
import { paginationSchema } from '../../lib/pagination.js'
import { passwordSchema } from '../../lib/password.js'

export const USER_STATUSES = ['pending', 'invited', 'active', 'suspended', 'deactivated']

const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullable()
    .optional()

const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,40}$/, 'Use 3–40 letters, numbers, dots, dashes or underscores')
  .nullable()
  .optional()
  .or(z.literal('').transform(() => null))

const phone = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ''))
  .refine((value) => value === '' || /^\+?\d{7,15}$/.test(value), 'Enter a valid mobile number')
  .transform((value) => value || null)
  .nullable()
  .optional()

export const userIdParams = z.object({ id: z.uuid() })

export const listUsersQuery = paginationSchema.extend({
  search: z.string().trim().optional(),
  status: z.enum(USER_STATUSES).optional(),
  roleId: z.uuid().optional(),
})

export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().transform((value) => value.toLowerCase()),
  username,
  phone,
  designation: optionalText(80),
  password: passwordSchema, // temporary; the user must change it at first sign-in
  roleIds: z.array(z.uuid()).max(20).default([]),
  defaultProjectRoleId: z.uuid().nullable().optional(),
  attendanceEnabled: z.boolean().nullable().optional(), // null: follow the project role
  activate: z.boolean().default(false), // true = active now (needs users.approve), false = waits for approval
})

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z
    .email()
    .transform((value) => value.toLowerCase())
    .optional(),
  username,
  phone,
  designation: optionalText(80),
  avatarUrl: z.url().nullable().optional(),
  defaultProjectRoleId: z.uuid().nullable().optional(),
  attendanceEnabled: z.boolean().nullable().optional(),
})

export const setUserRolesSchema = z.object({ roleIds: z.array(z.uuid()).max(20) })

export const statusChangeSchema = z.object({ reason: z.string().trim().max(500).optional() })

export const resetPasswordSchema = z.object({ password: passwordSchema })
