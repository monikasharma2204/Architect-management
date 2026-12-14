import 'dotenv/config'
import { z } from 'zod'

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  // Web addresses allowed to call the API (the Admin app, later the Portal). No default: set it in .env.
  CORS_ORIGINS: z.string().min(1, 'CORS_ORIGINS is required, e.g. http://localhost:5174'),
  JWT_ACCESS_SECRET: z.string().min(8),
  JWT_REFRESH_SECRET: z.string().min(8),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),
  LOGIN_RATE_LIMIT: z.coerce.number().int().positive().default(20),
  DASHBOARD_STARTING_SOON_DAYS: z.coerce.number().int().positive().default(30),
  DASHBOARD_NEAR_COMPLETION_PCT: z.coerce.number().int().min(1).max(100).default(85),
  GOOGLE_SERVICE_ACCOUNT_FILE: z.string().optional(),
  GOOGLE_DRIVE_ROOT_FOLDER_ID: z.string().optional(),
})

const parsed = schema
  .refine(
    (value) =>
      value.NODE_ENV !== 'production' ||
      [value.JWT_ACCESS_SECRET, value.JWT_REFRESH_SECRET].every((secret) => secret.length >= 32 && !secret.startsWith('change-me')),
    { message: 'Use long random JWT secrets (32+ characters) in production', path: ['JWT_ACCESS_SECRET'] },
  )
  .safeParse(process.env)
if (!parsed.success) {
  console.error('Invalid environment settings:')
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join('.')}: ${issue.message}`)
  process.exit(1)
}

export const env = {
  ...parsed.data,
  isProduction: parsed.data.NODE_ENV === 'production',
  corsOrigins: parsed.data.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
}
