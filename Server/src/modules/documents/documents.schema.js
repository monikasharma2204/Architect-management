import { z } from 'zod'
import { paginationSchema } from '../../lib/pagination.js'

export const projectParams = z.object({ projectId: z.uuid() })
export const documentParams = z.object({ id: z.uuid() })

export const listDocumentsQuery = paginationSchema.extend({
  category: z.string().trim().optional(),
  search: z.string().trim().optional(),
})

/** Metadata of a file already stored in Google Drive. */
export const revisionSchema = z.object({
  revisionLabel: z.string().trim().min(1).max(20),
  driveFileId: z.string().trim().min(1),
  driveWebLink: z.url().optional(),
  mimeType: z.string().max(120).optional(),
  sizeBytes: z.number().int().nonnegative().optional(),
  checksum: z.string().max(128).optional(),
  notes: z.string().trim().max(2000).optional(),
  submitForReview: z.boolean().default(false),
})

export const createDocumentSchema = z.object({
  category: z.string().trim().min(2).max(40),
  title: z.string().trim().min(2).max(200),
  discipline: z.string().trim().max(60).optional(),
  docNumber: z.string().trim().max(60).optional(),
  visibility: z.enum(['open', 'restricted']).default('open'),
  firstRevision: revisionSchema,
})

export const documentAccessSchema = z.object({
  visibility: z.enum(['open', 'restricted']),
  entries: z
    .array(
      z
        .object({ userId: z.uuid().optional(), roleId: z.uuid().optional(), level: z.enum(['view', 'edit', 'deny']) })
        .refine((e) => Boolean(e.userId) !== Boolean(e.roleId), 'Give either userId or roleId'),
    )
    .max(500),
})
