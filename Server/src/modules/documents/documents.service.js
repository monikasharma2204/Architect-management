import { prisma } from '../../config/db.js'
import { audit } from '../../lib/activity.js'
import { badRequest, forbidden, notFound } from '../../lib/httpError.js'
import { pageMeta, toPrismaPage } from '../../lib/pagination.js'
import { hasPermission, requirePermission } from '../../lib/permissions.js'

/**
 * Document-level access, on top of the module permission (drawings.view / drawings.upload) on the project:
 * - visibility "open": everyone with the module permission, except users with a "deny" entry.
 * - visibility "restricted": only users or project roles with a "view" or "edit" entry.
 *   Changing a restricted document needs an "edit" entry.
 * - Holders of drawings.manage_access on the project always see and manage every document.
 */
async function accessContext(req, projectId) {
  const manager = await hasPermission(req, 'drawings.manage_access', projectId)
  const member = await prisma.projectMember.findUnique({ where: { projectId_userId: { projectId, userId: req.user.id } }, select: { roleId: true } })
  return { manager, userId: req.user.id, roleId: member?.roleId ?? null }
}

function visibleWhere({ manager, userId, roleId }) {
  if (manager) return {}
  const holder = roleId ? { OR: [{ userId }, { roleId }] } : { userId }
  return {
    AND: [
      { NOT: { access: { some: { userId, level: 'deny' } } } },
      { OR: [{ visibility: 'open' }, { access: { some: { ...holder, level: { in: ['view', 'edit'] } } } }] },
    ],
  }
}

async function assertDocumentAccess(req, document, needEdit) {
  const context = await accessContext(req, document.projectId)
  if (context.manager) return
  const entries = await prisma.documentAccess.findMany({
    where: { documentId: document.id, OR: [{ userId: context.userId }, ...(context.roleId ? [{ roleId: context.roleId }] : [])] },
    select: { userId: true, level: true },
  })
  if (entries.some((e) => e.userId === context.userId && e.level === 'deny')) throw notFound('Document not found')
  if (document.visibility === 'restricted') {
    const levels = entries.map((e) => e.level)
    if (!levels.some((l) => l === 'view' || l === 'edit')) throw notFound('Document not found')
    if (needEdit && !levels.includes('edit')) throw forbidden('You can view this document but not change it')
  }
}

const revisionSelect = {
  id: true,
  revisionLabel: true,
  driveFileId: true,
  driveWebLink: true,
  mimeType: true,
  sizeBytes: true,
  notes: true,
  status: true,
  uploadedAt: true,
  uploadedBy: { select: { id: true, name: true } },
}

const documentSelect = {
  id: true,
  projectId: true,
  category: true,
  title: true,
  discipline: true,
  docNumber: true,
  status: true,
  visibility: true,
  createdAt: true,
  updatedAt: true,
  currentRevision: { select: revisionSelect },
}

export async function listDocuments(req, projectId, { category, search, ...page }) {
  const where = {
    ...visibleWhere(await accessContext(req, projectId)),
    projectId,
    deletedAt: null,
    ...(category ? { category } : {}),
    ...(search ? { title: { contains: search, mode: 'insensitive' } } : {}),
  }
  const [rows, total] = await Promise.all([
    prisma.document.findMany({ where, select: documentSelect, orderBy: { updatedAt: 'desc' }, ...toPrismaPage(page) }),
    prisma.document.count({ where }),
  ])
  return { data: rows, meta: pageMeta(page, total) }
}

async function loadDocument(req, id, permission) {
  const document = await prisma.document.findFirst({ where: { id, deletedAt: null }, select: documentSelect })
  if (!document) throw notFound('Document not found')
  await requirePermission(req, permission, document.projectId)
  await assertDocumentAccess(req, document, permission !== 'drawings.view')
  return document
}

export const getDocument = (req, id) => loadDocument(req, id, 'drawings.view')

/** Adds a revision, makes it current, and opens an approval when it is submitted for review. */
async function addRevision(tx, req, document, { submitForReview, ...revision }) {
  const created = await tx.documentRevision.create({
    data: { ...revision, documentId: document.id, uploadedById: req.user.id, status: submitForReview ? 'under_review' : 'draft' },
  })
  await tx.document.update({ where: { id: document.id }, data: { currentRevisionId: created.id } })
  await tx.documentRevision.updateMany({
    where: { documentId: document.id, id: { not: created.id }, status: { in: ['draft', 'approved'] } },
    data: { status: 'superseded' },
  })
  if (submitForReview) {
    await tx.approval.create({
      data: {
        projectId: document.projectId,
        entityType: 'document_revision',
        entityId: created.id,
        title: `${document.category === 'drawing' ? 'Drawing' : 'Document'} – ${document.title} (${created.revisionLabel})`,
        requestedById: req.user.id,
      },
    })
  }
  await audit(req, {
    projectId: document.projectId,
    moduleKey: 'drawings',
    action: document.category === 'drawing' ? 'drawing_uploaded' : 'document_uploaded',
    entityType: 'document_revision',
    entityId: created.id,
    summary: `${document.title} (${created.revisionLabel}) uploaded`,
  }, tx)
  return created
}

export async function createDocument(req, projectId, { firstRevision, ...data }) {
  const id = await prisma.$transaction(async (tx) => {
    const document = await tx.document.create({
      data: { ...data, projectId, createdById: req.user.id },
    })
    await addRevision(tx, req, document, firstRevision)
    return document.id
  })
  return getDocument(req, id)
}

export async function listRevisions(req, id) {
  await loadDocument(req, id, 'drawings.view')
  return prisma.documentRevision.findMany({ where: { documentId: id }, select: revisionSelect, orderBy: { uploadedAt: 'desc' } })
}

export async function createRevision(req, id, revision) {
  const document = await loadDocument(req, id, 'drawings.upload')
  await prisma.$transaction((tx) => addRevision(tx, req, document, revision))
  return getDocument(req, id)
}

// ── Document-level access ──

const accessSelect = {
  id: true,
  level: true,
  createdAt: true,
  user: { select: { id: true, name: true, email: true } },
  role: { select: { id: true, name: true } },
}

async function loadForAccess(req, id) {
  const document = await prisma.document.findFirst({ where: { id, deletedAt: null }, select: { id: true, title: true, projectId: true, visibility: true } })
  if (!document) throw notFound('Document not found')
  await requirePermission(req, 'drawings.manage_access', document.projectId)
  return document
}

export async function getDocumentAccess(req, id) {
  const document = await loadForAccess(req, id)
  const entries = await prisma.documentAccess.findMany({ where: { documentId: id }, select: accessSelect, orderBy: { createdAt: 'asc' } })
  return { visibility: document.visibility, entries }
}

/** Replaces the document's visibility and access list. Users must be project members; roles must be project roles. */
export async function setDocumentAccess(req, id, { visibility, entries }) {
  const document = await loadForAccess(req, id)
  const userIds = entries.filter((e) => e.userId).map((e) => e.userId)
  const roleIds = entries.filter((e) => e.roleId).map((e) => e.roleId)
  if (new Set(userIds).size !== userIds.length || new Set(roleIds).size !== roleIds.length) throw badRequest('Each user or role can appear only once')

  const members = await prisma.projectMember.count({ where: { projectId: document.projectId, userId: { in: userIds } } })
  if (members !== userIds.length) throw badRequest('Every user must be a member of the project')
  const roles = await prisma.role.count({ where: { id: { in: roleIds }, scope: 'project' } })
  if (roles !== roleIds.length) throw badRequest('Every role must be a project role')
  if (entries.some((e) => e.roleId && e.level === 'deny')) throw badRequest('"deny" applies to single users only')

  await prisma.$transaction(async (tx) => {
    await tx.document.update({ where: { id }, data: { visibility } })
    await tx.documentAccess.deleteMany({ where: { documentId: id } })
    await tx.documentAccess.createMany({ data: entries.map((e) => ({ ...e, documentId: id, grantedById: req.user.id })) })
    await audit(req, { projectId: document.projectId, moduleKey: 'drawings', action: 'document_access_changed', entityType: 'document', entityId: id, summary: `Access updated for ${document.title}`, metadata: { visibility, entries } }, tx)
  })
  return getDocumentAccess(req, id)
}
