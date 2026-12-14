import { z } from 'zod'
import { paginationSchema } from '../../lib/pagination.js'

export const approvalParams = z.object({ id: z.uuid() })

export const listApprovalsQuery = paginationSchema.extend({
  status: z.enum(['pending', 'approved', 'rejected', 'returned']).default('pending'),
  projectId: z.uuid().optional(),
  entityType: z.string().optional(),
})

export const decisionSchema = z.object({
  decision: z.enum(['approved', 'rejected', 'returned']),
  remarks: z.string().trim().max(2000).optional(),
})
