import { z } from 'zod'
import { DOCUMENT_CATEGORY_KEYS } from '../../config/drawings.js'

export const projectParams = z.object({ projectId: z.uuid() })
export const memberParams = projectParams.extend({ memberId: z.uuid() })

export const memberDrawingAccessSchema = z.object({
  disciplineAccess: z.enum(['all', 'selected']),
  disciplineIds: z.array(z.uuid()).max(100).default([]),
  consultantDesignationId: z.uuid().nullable().optional(),
})

// Where to return after Google sign-in: the project page (default) or the Drawings page.
export const connectStorageSchema = z.object({ returnTo: z.enum(['project', 'drawings']).default('project'), connectionId: z.uuid().optional() })
export const connectionParams = z.object({ projectId: z.uuid(), connectionId: z.uuid() })
export const updateConnectionSchema = z.object({ acceptsUploads: z.boolean() })
export const disconnectStorageSchema = z.object({ confirmCode: z.string().trim().min(1).max(50) })

// Google's redirect back after sign-in. Unknown keys (scope, authuser, prompt) are ignored.
export const oauthCallbackQuery = z.object({
  state: z.string().max(200).optional(),
  code: z.string().max(2000).optional(),
  error: z.string().max(200).optional(),
})

const text = (max) => z.string().trim().max(max)
const optionalId = z.uuid().optional().or(z.literal('').transform(() => undefined))

export const folderParams = z.object({ folderId: z.uuid() })
export const folderSchema = z.object({ name: text(80).min(1, 'Enter a folder name') })
export const moveToFolderSchema = z.object({ folderId: z.uuid().nullable() })

const disciplineName = text(60).min(2, 'Enter the discipline name')
const disciplineCode = text(6)
  .regex(/^[A-Za-z][A-Za-z0-9]*$/, 'Use a short code of letters and numbers, for example SW')
  .transform((code) => code.toUpperCase())
export const disciplineParams = z.object({ disciplineId: z.uuid() })
export const createDisciplineSchema = z.object({ name: disciplineName, code: disciplineCode })
export const updateDisciplineSchema = z
  .object({ name: disciplineName.optional(), code: disciplineCode.optional(), isActive: z.boolean().optional() })
  .refine((body) => Object.values(body).some((value) => value !== undefined), 'Nothing to change')

export const uploadIdParams = z.object({ uploadId: z.uuid() })

export const startUploadSchema = z.discriminatedUnion('target', [
  z.object({
    target: z.literal('new_drawing'),
    drawing: z.object({
      docNumber: text(50).min(1, 'Enter the drawing number').regex(/^[A-Za-z0-9][A-Za-z0-9 ._\-/]*$/, 'Use letters, numbers, spaces and - . / _ only'),
      title: text(200).min(2, 'Enter the drawing name'),
      disciplineId: z.uuid('Choose a discipline'),
      folderId: optionalId,
      level: text(60).optional(),
      description: text(2000).optional(),
    }),
    fileName: text(200).min(1),
    size: z.number().int().positive(),
    storageConnectionId: optionalId, // another connected Google Drive (storage managers only)
    issueStatusKey: text(50).optional(),
    notes: text(2000).optional(),
  }),
  z.object({
    target: z.literal('new_document'),
    document: z.object({
      title: text(200).min(2, 'Enter the document name'),
      category: z.enum(DOCUMENT_CATEGORY_KEYS, 'Choose a document type'),
      docNumber: text(50)
        .regex(/^[A-Za-z0-9][A-Za-z0-9 ._\-/]*$/, 'Use letters, numbers, spaces and - . / _ only')
        .optional()
        .or(z.literal('').transform(() => undefined)),
      disciplineId: z.uuid().optional().or(z.literal('').transform(() => undefined)),
      folderId: optionalId,
      level: text(60).optional(),
      description: text(2000).optional(),
      linkedDocumentId: z.uuid().optional().or(z.literal('').transform(() => undefined)),
      taskId: z.uuid().optional().or(z.literal('').transform(() => undefined)),
    }),
    fileName: text(200).min(1),
    size: z.number().int().positive(),
    storageConnectionId: optionalId, // another connected Google Drive (storage managers only)
    notes: text(2000).optional(),
  }),
  z.object({
    target: z.literal('new_revision'),
    documentId: z.uuid(),
    fileName: text(200).min(1),
    size: z.number().int().positive(),
    storageConnectionId: optionalId, // another connected Google Drive (storage managers only)
    issueStatusKey: text(50).optional(),
    notes: text(2000).optional(),
  }),
])

const day = z.iso.date().transform((value) => new Date(`${value}T00:00:00.000Z`))
const paging = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
}

const folderFilter = z.union([z.uuid(), z.literal('none')]).optional()

export const registerQuery = z.object({
  q: text(100).optional(),
  folderId: folderFilter,
  disciplineId: z.uuid().optional(),
  // register: only drawings with a current GFC (the formal register); all: everything this person may see.
  scope: z.enum(['register', 'all']).default('all'),
  level: text(60).optional(),
  classification: text(50).optional(),
  approval: z.enum(['gfc', 'no_gfc', 'under_review', 'rejected', 'issued']).optional(),
  revision: text(20).optional(),
  from: day.optional(),
  to: day.optional(),
  ...paging,
})

export const documentsQuery = z.object({
  q: text(100).optional(),
  category: z.enum(DOCUMENT_CATEGORY_KEYS).optional(),
  folderId: folderFilter,
  disciplineId: z.uuid().optional(),
  ...paging,
})

export const archiveQuery = z.object({
  status: z.enum(['archived', 'deleted']).default('archived'),
  q: text(100).optional(),
  ...paging,
})

export const documentParams = z.object({ documentId: z.uuid() })
export const revisionParams = z.object({ revisionId: z.uuid() })
export const approveSchema = z.object({ comment: text(2000).optional() })
export const rejectSchema = z.object({ comment: text(2000).min(10, 'Please explain what needs to change (at least 10 characters).') })
export const archiveSchema = z.object({ reason: text(500).optional(), confirmGfc: z.boolean().optional() })
export const trashSchema = z.object({
  reason: text(500).min(10, 'Please give a reason (at least 10 characters).'),
  confirmText: text(200).min(1, 'Type the number to confirm.'),
})
export const ticketSchema = z.object({ disposition: z.enum(['inline', 'attachment']).default('attachment') })
export const fileTokenParams = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{20,100}$/) })

export const transmittalParams = z.object({ transmittalId: z.uuid() })
export const transmittalsQuery = z.object({
  status: z.enum(['draft', 'issued', 'cancelled']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
})
export const createTransmittalSchema = z.object({
  subject: text(200).min(3, 'Enter a subject'),
  purpose: z.enum(['for_construction', 'for_information', 'for_approval', 'for_coordination', 'for_tender', 'for_record'], 'Choose a purpose'),
  remarks: text(2000).optional(),
  items: z
    .array(z.object({ documentId: z.uuid(), revisionId: z.uuid().optional(), copies: z.number().int().min(1).max(50).optional() }))
    .min(1, 'Add at least one drawing')
    .max(200),
  recipients: z
    .array(
      z.union([
        z.object({ userId: z.uuid() }),
        z.object({ name: text(120).min(2, 'Enter the recipient’s name'), company: text(120).optional() }),
      ]),
    )
    .min(1, 'Add at least one recipient')
    .max(50),
  issue: z.boolean().default(false),
})
export const cancelTransmittalSchema = z.object({ reason: text(500).min(5, 'Please give a reason.') })
