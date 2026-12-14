import { z } from 'zod'

export const contentParams = z.object({ id: z.uuid() })

export const publicQuery = z.object({ section: z.string().trim().optional() })

export const listContentQuery = z.object({
  section: z.string().trim().optional(),
  status: z.enum(['draft', 'published']).optional(),
})

export const createContentSchema = z.object({
  sectionKey: z.string().trim().min(2).max(40),
  slug: z.string().trim().regex(/^[a-z0-9-]+$/, 'Use lowercase letters, numbers and dashes').max(120),
  title: z.string().trim().min(1).max(200),
  body: z.record(z.string(), z.unknown()).default({}),
  status: z.enum(['draft', 'published']).default('draft'),
  sortOrder: z.number().int().default(0),
  media: z
    .array(z.object({ driveFileId: z.string().optional(), url: z.url().optional(), altText: z.string().max(200).optional(), sortOrder: z.number().int().default(0) }))
    .default([]),
})

export const updateContentSchema = createContentSchema.partial()
