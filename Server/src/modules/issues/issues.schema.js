import { z } from 'zod'
import { paginationSchema } from '../../lib/pagination.js'

const status = z.enum(['open', 'in_progress', 'resolved', 'closed'])
const severity = z.enum(['low', 'medium', 'high'])

export const projectParams = z.object({ projectId: z.uuid() })
export const issueParams = z.object({ id: z.uuid() })

export const listIssuesQuery = paginationSchema.extend({ status: status.optional(), severity: severity.optional() })

export const createIssueSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(4000).optional(),
  category: z.string().trim().max(60).optional(),
  severity: severity.default('medium'),
  assignedToId: z.uuid().optional(),
})

export const updateIssueSchema = createIssueSchema.partial().extend({ status: status.optional() })
