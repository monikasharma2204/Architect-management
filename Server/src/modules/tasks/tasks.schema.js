import { z } from 'zod'
import { paginationSchema } from '../../lib/pagination.js'

const isoDate = z.iso.date().transform((value) => new Date(value))
const status = z.enum(['todo', 'in_progress', 'in_review', 'done', 'cancelled'])

export const projectParams = z.object({ projectId: z.uuid() })
export const taskParams = z.object({ id: z.uuid() })

export const listTasksQuery = paginationSchema.extend({
  status: status.optional(),
  assigneeId: z.uuid().optional(),
  overdue: z.stringbool().optional(),
})

export const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(4000).optional(),
  parentTaskId: z.uuid().optional(),
  assigneeId: z.uuid().optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  startDate: isoDate.optional(),
  dueDate: isoDate.optional(),
})

export const updateTaskSchema = createTaskSchema.partial().extend({ status: status.optional() })
