import { z } from 'zod'
import { PORTAL_KEYS } from '../../config/portals.js'

export const roleIdParams = z.object({ id: z.uuid() })

export const listRolesQuery = z.object({ scope: z.enum(['global', 'project']).optional() })

export const createRoleSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).nullable().optional(),
  scope: z.enum(['global', 'project']).default('project'),
  portal: z.enum(PORTAL_KEYS).optional(), // defaults to Admin for company-wide roles, Site Team for project roles
  permissionKeys: z.array(z.string()).max(500).default([]),
})

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(240).nullable().optional(),
  portal: z.enum(PORTAL_KEYS).optional(),
})

export const setRolePermissionsSchema = z.object({
  permissionKeys: z.array(z.string()).max(500),
})
