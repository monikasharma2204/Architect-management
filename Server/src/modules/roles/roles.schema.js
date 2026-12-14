import { z } from 'zod'

export const roleIdParams = z.object({ id: z.uuid() })

export const listRolesQuery = z.object({ scope: z.enum(['global', 'project']).optional() })

export const createRoleSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(240).nullable().optional(),
  scope: z.enum(['global', 'project']).default('project'),
  permissionKeys: z.array(z.string()).max(500).default([]),
})

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  description: z.string().trim().max(240).nullable().optional(),
})

export const setRolePermissionsSchema = z.object({
  permissionKeys: z.array(z.string()).max(500),
})
