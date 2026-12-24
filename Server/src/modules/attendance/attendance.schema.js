import { z } from 'zod'
import { paginationSchema } from '../../lib/pagination.js'
import { isTimezone } from '../../lib/timezone.js'

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a time such as 09:30')
const date = z.iso.date()

export const DAY_STATUSES = ['completed', 'checked_in', 'missing_check_out', 'weekly_off', 'not_marked', 'absent', 'elsewhere']

export const checkInSchema = z.object({ projectId: z.uuid().optional() })
export const historyQuery = z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Choose a month').optional() })

export const correctionSchema = z.object({
  workDate: date,
  projectId: z.uuid().optional(), // needed only when the day has no record and there are several projects
  checkIn: time,
  checkOut: time.nullable().optional(),
  reason: z.string().trim().min(5, 'Please write a short reason').max(500),
})

export const listQuery = paginationSchema.extend({
  date: date.optional(),
  projectId: z.uuid().optional(),
  status: z.enum([...DAY_STATUSES, 'present']).optional(),
  search: z.string().trim().max(120).optional(),
})

export const correctionsQuery = paginationSchema.extend({
  projectId: z.uuid().optional(),
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
})

export const idParams = z.object({ id: z.uuid() })
export const projectParams = z.object({ projectId: z.uuid() })
export const approveSchema = z.object({ note: z.string().trim().max(500).optional() })
export const rejectSchema = z.object({ note: z.string().trim().min(5, 'Please write a short reason').max(500) })

export const policySchema = z
  .object({
    startTime: time,
    endTime: time,
    absentCutoff: time,
    graceMinutes: z.number().int().min(0).max(240),
    weeklyHolidays: z
      .array(z.number().int().min(0).max(6))
      .max(6, 'At least one day must be a working day')
      .transform((days) => [...new Set(days)].sort()),
    timezone: z.string().max(64).refine(isTimezone, 'Choose a valid timezone'),
  })
  .refine((v) => v.endTime > v.startTime, { message: 'End time must be after the start time', path: ['endTime'] })
  .refine((v) => v.absentCutoff >= v.startTime, { message: 'The cutoff cannot be before the start time', path: ['absentCutoff'] })
