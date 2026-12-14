import bcrypt from 'bcryptjs'
import { z } from 'zod'

/** Password rules for every password set through the API or the setup script. */
export const PASSWORD_RULES = 'At least 10 characters, with at least one letter and one number'

export const passwordSchema = z
  .string()
  .min(10, PASSWORD_RULES)
  .max(128, 'At most 128 characters')
  .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), PASSWORD_RULES)

export const hashPassword = (password) => bcrypt.hash(password, 12)
export const checkPassword = (password, hash) => (hash ? bcrypt.compare(password, hash) : false)

/** Returns an error message, or null when the password is acceptable. */
export function passwordProblem(password) {
  const result = passwordSchema.safeParse(password)
  return result.success ? null : result.error.issues[0].message
}
