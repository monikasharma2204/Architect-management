import { z } from 'zod'
import { PROJECT_SORTS, PROJECT_TIMELINES, PROJECT_TYPES } from '../../config/projects.js'
import { canonicalState } from '../../config/indiaStates.js'
import { paginationSchema } from '../../lib/pagination.js'

const isoDate = z.iso.date().transform((value) => new Date(value))
const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullable()
    .optional()

export const PROJECT_STATUSES = ['planned', 'active', 'on_hold', 'completed', 'cancelled']

export const projectParams = z.object({ projectId: z.uuid() })
export const memberParams = projectParams.extend({ memberId: z.uuid() })

export const listProjectsQuery = paginationSchema.extend({
  status: z.enum(PROJECT_STATUSES).optional(),
  search: z.string().trim().max(120).optional(),
  archived: z.enum(['false', 'true', 'all']).default('false'),
  type: z.enum(PROJECT_TYPES).optional(),
  city: z.string().trim().max(80).optional(),
  timeline: z.enum(PROJECT_TIMELINES).optional(),
  sort: z.enum(PROJECT_SORTS).default('updated'),
})

const datesInOrder = (value) => !value.startDate || !value.plannedEndDate || value.plannedEndDate >= value.startDate
const DATE_ORDER = { message: 'Planned end date must be on or after the start date', path: ['plannedEndDate'] }

const projectFields = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{1,29}$/, 'Use 2–30 letters, numbers or dashes, e.g. AC-107'),
  name: z.string().trim().min(2).max(160),
  description: optionalText(2000),
  type: z.enum(PROJECT_TYPES).nullable().optional(),
  clientName: optionalText(160),
  location: optionalText(240),
  city: optionalText(80),
  // Must be an Indian state or union territory; saved with its official spelling.
  state: z
    .string()
    .trim()
    .max(80)
    .refine((value) => !value || canonicalState(value), 'Choose a state or union territory from the list')
    .transform((value) => (value ? canonicalState(value) : null))
    .nullable()
    .optional(),
  floors: z
    .string()
    .trim()
    .max(20)
    .regex(/^$|^[A-Za-z0-9+ -]+$/, 'Use a short format such as G+2 or B+G+10')
    .transform((value) => value.toUpperCase() || null)
    .nullable()
    .optional(),
  status: z.enum(PROJECT_STATUSES).default('planned'),
  health: z.enum(['on_track', 'at_risk', 'delayed']).nullable().optional(),
  startDate: isoDate.nullable().optional(),
  plannedEndDate: isoDate.nullable().optional(),
  progressPct: z.number().int().min(0).max(100).default(0),
})

const teamMember = z.object({ userId: z.uuid(), roleId: z.uuid().nullable().optional() })

export const createProjectSchema = projectFields
  .extend({
    // Team assigned while creating. The creator is always added as well.
    members: z
      .array(teamMember)
      .max(200)
      .refine((list) => new Set(list.map((m) => m.userId)).size === list.length, 'Each person can be added only once')
      .default([]),
  })
  .refine(datesInOrder, DATE_ORDER)

export const updateProjectSchema = projectFields
  .partial()
  .extend({ actualEndDate: isoDate.nullable().optional() })
  .refine(datesInOrder, DATE_ORDER)

export const archiveSchema = z.object({ reason: z.string().trim().max(500).optional() })

export const addMemberSchema = z.object({
  userId: z.uuid(),
  roleId: z.uuid().nullable().optional(), // defaults to the user's default project role
  designation: optionalText(80),
})

export const updateMemberSchema = addMemberSchema.omit({ userId: true })

export const memberOverridesSchema = z.object({
  overrides: z.array(z.object({ permissionKey: z.string(), effect: z.enum(['allow', 'deny']) })).max(500),
})

export const deleteProjectSchema = z.object({
  // The project code, typed again to confirm.
  confirmCode: z.string().trim().min(1, 'Type the project code to confirm'),
})
