import { prisma } from '../../config/db.js'
import { audit } from '../../lib/activity.js'
import { badRequest, conflict, forbidden, notFound } from '../../lib/httpError.js'
import { disciplineWhere, drawingContext } from './drawings.access.js'
import { canSeeDocument, documentActions, P } from './drawings.policy.js'
import { drawingWhere } from './register.service.js'

/**
 * Folders that sort a project's drawings and documents in the app. They do not change who may see a
 * drawing, and files keep their place in Google Drive (by discipline).
 * - Anyone who can upload may create a folder.
 * - Its creator, or a holder of drawings.settings, may rename or delete it.
 * - Deleting a folder never deletes drawings: they become "Not in a folder".
 */
const MODULE = 'drawings'
const nameKeyOf = (name) => name.toLowerCase()

const canCreate = (ctx) => ctx.permissions.has(P.upload) || ctx.permissions.has(P.documentsUpload)
const canManage = (ctx, folder) => ctx.permissions.has(P.settings) || (canCreate(ctx) && folder.createdById === ctx.userId)

async function projectContext(req, projectId) {
  const project = await prisma.project.findFirst({ where: { id: projectId, deletedAt: null }, select: { id: true, archivedAt: true } })
  if (!project) throw notFound('Project not found')
  const ctx = await drawingContext(req, projectId)
  if (!ctx.permissions.has(P.view) && !ctx.permissions.has(P.documentsView)) throw forbidden()
  return { ctx, project }
}

/** Folders with how many records in each this person may see. `null` as key = not in a folder. */
export async function listFolders(req, projectId) {
  const { ctx } = await projectContext(req, projectId)
  const count = async (allowed, where) => {
    if (!allowed) return new Map()
    const rows = await prisma.document.groupBy({ by: ['folderId'], where, _count: { _all: true } })
    return new Map(rows.map((row) => [row.folderId, row._count._all]))
  }
  const [folders, all, register, documents] = await Promise.all([
    prisma.drawingFolder.findMany({ where: { projectId }, orderBy: { name: 'asc' }, select: { id: true, name: true, createdById: true } }),
    count(ctx.permissions.has(P.view), drawingWhere(req, ctx, projectId, { scope: 'all' })),
    count(ctx.permissions.has(P.view), drawingWhere(req, ctx, projectId, { scope: 'register' })),
    count(ctx.permissions.has(P.documentsView), { projectId, kind: 'document', status: 'active', deletedAt: null, ...disciplineWhere(ctx) }),
  ])
  const counts = (id) => ({ all: all.get(id) ?? 0, register: register.get(id) ?? 0, documents: documents.get(id) ?? 0 })
  const rows = folders.map(({ createdById, ...folder }) => ({ ...folder, counts: counts(folder.id), canManage: canManage(ctx, { createdById }) }))
  return {
    // People who only view are not shown folders that hold nothing for them.
    folders: canCreate(ctx) ? rows : rows.filter((f) => f.counts.all || f.counts.documents),
    unfiled: counts(null),
    canCreate: canCreate(ctx),
  }
}

async function assertNameFree(projectId, name, exceptId) {
  const taken = await prisma.drawingFolder.findFirst({
    where: { projectId, nameKey: nameKeyOf(name), ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { id: true },
  })
  if (taken) throw conflict(`This project already has a folder called ${name}.`)
}

/** Two people saving the same name at the same moment: the database refuses the second. */
const uniqueName = (name) => (error) => {
  if (error.code === 'P2002') throw conflict(`This project already has a folder called ${name}.`)
  throw error
}

export async function createFolder(req, projectId, { name }) {
  const { ctx, project } = await projectContext(req, projectId)
  if (project.archivedAt) throw badRequest('This project is archived and read-only')
  if (!canCreate(ctx)) throw forbidden('You cannot create folders here.')
  await assertNameFree(projectId, name)
  const folder = await prisma
    .$transaction(async (tx) => {
      const row = await tx.drawingFolder.create({ data: { projectId, name, nameKey: nameKeyOf(name), createdById: req.user.id }, select: { id: true, name: true } })
      await audit(req, { projectId, moduleKey: MODULE, action: 'folder.created', entityType: 'drawing_folder', entityId: row.id, summary: `Folder ${name} created` }, tx)
      return row
    })
    .catch(uniqueName(name))
  return folder
}

async function loadManaged(req, folderId) {
  const folder = await prisma.drawingFolder.findUnique({ where: { id: folderId } })
  if (!folder) throw notFound('Folder not found')
  const ctx = await drawingContext(req, folder.projectId)
  if (!ctx.permissions.has(P.view) && !ctx.permissions.has(P.documentsView)) throw notFound('Folder not found')
  if (!canManage(ctx, folder)) throw forbidden('Only the person who made this folder, or an Admin, can change it.')
  return folder
}

export async function renameFolder(req, folderId, { name }) {
  const folder = await loadManaged(req, folderId)
  await assertNameFree(folder.projectId, name, folderId)
  return prisma
    .$transaction(async (tx) => {
      const row = await tx.drawingFolder.update({ where: { id: folderId }, data: { name, nameKey: nameKeyOf(name) }, select: { id: true, name: true } })
      await audit(
        req,
        { projectId: folder.projectId, moduleKey: MODULE, action: 'folder.renamed', entityType: 'drawing_folder', entityId: folderId, summary: `Folder ${folder.name} renamed to ${name}` },
        tx,
      )
      return row
    })
    .catch(uniqueName(name))
}

export async function deleteFolder(req, folderId) {
  const folder = await loadManaged(req, folderId)
  await prisma.$transaction(async (tx) => {
    await tx.drawingFolder.delete({ where: { id: folderId } }) // its drawings stay, with no folder
    await audit(
      req,
      { projectId: folder.projectId, moduleKey: MODULE, action: 'folder.deleted', entityType: 'drawing_folder', entityId: folderId, summary: `Folder ${folder.name} deleted (its drawings were kept)` },
      tx,
    )
  })
  return { id: folderId }
}

/** The folder, when it belongs to this project. */
export async function folderInProject(projectId, folderId, db = prisma) {
  return folderId ? db.drawingFolder.findFirst({ where: { id: folderId, projectId }, select: { id: true, name: true } }) : null
}

/** Puts a drawing or document in a folder, or takes it out (`folderId: null`). */
export async function moveToFolder(req, documentId, { folderId }) {
  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      id: true, projectId: true, kind: true, status: true, docNumber: true, title: true, disciplineId: true, createdById: true, currentGfcRevisionId: true,
      revisions: { where: { uploadedById: req.user.id }, select: { id: true }, take: 1 },
    },
  })
  if (!document) throw notFound('Drawing not found')
  const ctx = await drawingContext(req, document.projectId)
  const uploadedByMe = document.createdById === req.user.id || document.revisions.length > 0
  if (!canSeeDocument(ctx, document, { uploadedByMe })) throw notFound('Drawing not found')
  if (!documentActions(ctx, document).moveToFolder) throw forbidden('You cannot move this drawing.')
  const folder = await folderInProject(document.projectId, folderId)
  if (folderId && !folder) throw badRequest('Choose a folder from this project.')

  const label = [document.docNumber, document.title].filter(Boolean).join(' ')
  await prisma.$transaction(async (tx) => {
    await tx.document.update({ where: { id: documentId }, data: { folderId: folder?.id ?? null } })
    await audit(
      req,
      {
        projectId: document.projectId,
        moduleKey: MODULE,
        action: 'drawing.moved',
        entityType: 'document',
        entityId: documentId,
        summary: folder ? `${label} moved to folder ${folder.name}` : `${label} taken out of its folder`,
      },
      tx,
    )
  })
  return { id: documentId, folder }
}
