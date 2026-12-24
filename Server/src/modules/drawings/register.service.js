import { prisma } from '../../config/db.js'
import { forbidden, notFound } from '../../lib/httpError.js'
import { pageMeta, toPrismaPage } from '../../lib/pagination.js'
import { disciplineWhere, drawingContext } from './drawings.access.js'
import { canListRevision, canSeeDocument, documentActions, P, seesUnreleased } from './drawings.policy.js'
import { recoverableUntil } from './lifecycle.service.js'

/**
 * The drawing register for one project. Every row passes the same policy as the drawing page:
 * project membership, permission, discipline, and (for site roles) a current GFC.
 * File addresses are never listed; files are opened through the Server only.
 */
const revisionSelect = {
  id: true,
  revisionNo: true,
  revisionLabel: true,
  status: true,
  uploadedAt: true,
  uploadedById: true,
  fileName: true,
  extension: true,
  sizeBytes: true,
  driveFileId: true,
  issueStatus: { select: { key: true, name: true, isGfc: true } },
  uploadedBy: { select: { id: true, name: true } },
}

const documentSelect = {
  id: true,
  kind: true,
  status: true,
  docNumber: true,
  title: true,
  level: true,
  disciplineId: true,
  createdById: true,
  updatedAt: true,
  currentGfcRevisionId: true,
  latestIssuedRevisionId: true,
  discipline: { select: { id: true, key: true, name: true, code: true } },
  folder: { select: { id: true, name: true } },
  currentGfcRevision: { select: revisionSelect },
  latestRevision: { select: revisionSelect },
}

const revisionView = ({ driveFileId, ...revision }) => ({ ...revision, hasFile: Boolean(driveFileId), sizeBytes: revision.sizeBytes == null ? null : Number(revision.sizeBytes) })

/** The approval filter, in the same words as the UI. */
function approvalWhere(approval) {
  switch (approval) {
    case 'gfc':
      return { currentGfcRevisionId: { not: null } }
    case 'no_gfc':
      return { currentGfcRevisionId: null }
    case 'under_review':
    case 'rejected':
    case 'issued':
      return { latestRevision: { status: approval } }
    default:
      return null
  }
}

/** The folder filter: a folder id, or "none" for records in no folder. */
const folderWhere = (folderId) => (folderId ? { folderId: folderId === 'none' ? null : folderId } : {})

/** Drawings the person may see on a project, with the register filters applied. */
export function drawingWhere(req, ctx, projectId, filters) {
  const { q, disciplineId, folderId, level, classification, approval, revision, from, to, scope } = filters
  const unreleased = seesUnreleased(ctx)
  const and = [disciplineWhere(ctx)]
  if (!unreleased) and.push({ OR: [{ currentGfcRevisionId: { not: null } }, { revisions: { some: { uploadedById: req.user.id } } }] })
  if (scope === 'register') and.push({ currentGfcRevisionId: { not: null } })
  if (q) and.push({ OR: [{ docNumber: { contains: q, mode: 'insensitive' } }, { title: { contains: q, mode: 'insensitive' } }] })
  if (level) and.push({ level: { equals: level, mode: 'insensitive' } })
  if (revision) {
    and.push({
      OR: [
        { currentGfcRevision: { revisionLabel: { equals: revision, mode: 'insensitive' } } },
        ...(unreleased ? [{ latestRevision: { revisionLabel: { equals: revision, mode: 'insensitive' } } }] : []),
      ],
    })
  }
  // People who only see GFC drawings cannot filter by work in progress (it would reveal it).
  if (approval) {
    const where = unreleased || ['gfc'].includes(approval) ? approvalWhere(approval) : null
    and.push(where ?? { id: { in: [] } })
  }
  if (classification) {
    and.push(
      unreleased
        ? { OR: [{ currentGfcRevision: { issueStatus: { key: classification } } }, { latestRevision: { issueStatus: { key: classification } } }] }
        : { currentGfcRevision: { issueStatus: { key: classification } } },
    )
  }
  if (from || to) {
    const range = { ...(from ? { gte: from } : {}), ...(to ? { lt: new Date(to.getTime() + 24 * 60 * 60 * 1000) } : {}) }
    and.push(unreleased ? { latestRevision: { uploadedAt: range } } : { currentGfcRevision: { uploadedAt: range } })
  }
  return { projectId, kind: 'drawing', status: 'active', deletedAt: null, ...(disciplineId ? { disciplineId } : {}), ...folderWhere(folderId), AND: and }
}

async function assertProject(projectId) {
  const project = await prisma.project.findFirst({ where: { id: projectId, deletedAt: null }, select: { id: true } })
  if (!project) throw notFound('Project not found')
}

export async function listDrawings(req, projectId, filters) {
  await assertProject(projectId)
  const ctx = await drawingContext(req, projectId)
  if (!ctx.permissions.has(P.view)) throw forbidden()
  const { page, limit } = filters
  const where = drawingWhere(req, ctx, projectId, filters)

  const [rows, total, levels] = await Promise.all([
    prisma.document.findMany({ where, select: documentSelect, orderBy: [{ docNumberKey: 'asc' }, { title: 'asc' }], ...toPrismaPage({ page, limit }) }),
    prisma.document.count({ where }),
    // Floors used on this project's visible drawings, for the Floor filter.
    prisma.document.findMany({
      where: { ...drawingWhere(req, ctx, projectId, { scope: filters.scope }), level: { not: null } },
      distinct: ['level'],
      select: { level: true },
      orderBy: { level: 'asc' },
      take: 100,
    }),
  ])

  const data = rows
    .filter((doc) => canSeeDocument(ctx, doc, { uploadedByMe: doc.createdById === req.user.id || doc.latestRevision?.uploadedById === req.user.id }))
    .map(({ currentGfcRevision, latestRevision, createdById, ...doc }) => {
      const latest = latestRevision && canListRevision(ctx, doc, latestRevision) ? revisionView(latestRevision) : null
      return {
        ...doc,
        currentGfc: currentGfcRevision ? revisionView(currentGfcRevision) : null,
        latest: latest && latest.id !== currentGfcRevision?.id ? latest : null,
        // A newer version exists that is not GFC yet: the GFC copy on site may soon be outdated.
        hasNewerWork: Boolean(latest && currentGfcRevision && latest.revisionNo > currentGfcRevision.revisionNo),
        actions: documentActions(ctx, { ...doc, createdById }),
      }
    })
  return { data, meta: { ...pageMeta({ page, limit }, total), levels: levels.map((l) => l.level) } }
}

/** Numbers for the overview cards. Each figure only counts what this person may see. */
export async function drawingStats(req, projectId) {
  await assertProject(projectId)
  const ctx = await drawingContext(req, projectId)
  const has = (key) => ctx.permissions.has(key)
  if (!has(P.view) && !has(P.documentsView)) throw forbidden()
  const base = { projectId, deletedAt: null, ...disciplineWhere(ctx) }
  const count = (where) => prisma.document.count({ where: { ...base, ...where } })
  const visible = has(P.view) ? drawingWhere(req, ctx, projectId, {}) : null

  const [total, gfc, waiting, rejected, documents, archived, trash] = await Promise.all([
    visible ? prisma.document.count({ where: visible }) : null,
    visible ? count({ kind: 'drawing', status: 'active', currentGfcRevisionId: { not: null } }) : null,
    has(P.approve) || seesUnreleased(ctx)
      ? prisma.documentRevision.count({ where: { status: 'under_review', document: { ...base, kind: 'drawing', status: 'active' } } })
      : null,
    has(P.upload) ? prisma.documentRevision.count({ where: { status: 'rejected', uploadedById: req.user.id, document: { ...base, status: 'active' }, resubmissions: { none: {} } } }) : null,
    has(P.documentsView) ? count({ kind: 'document', status: 'active' }) : null,
    has(P.archive) ? count({ status: 'archived' }) : null,
    has(P.delete) || has(P.archive) ? prisma.document.count({ where: { projectId, status: 'deleted', ...disciplineWhere(ctx) } }) : null,
  ])
  return { total, gfc, waiting, rejected, documents, archived, trash }
}

/** Other project documents (site instructions, specifications, certificates…). */
export async function listDocuments(req, projectId, { q, category, disciplineId, folderId, page, limit }) {
  await assertProject(projectId)
  const ctx = await drawingContext(req, projectId)
  if (!ctx.permissions.has(P.documentsView)) throw forbidden()
  const and = [disciplineWhere(ctx)]
  if (q) and.push({ OR: [{ docNumber: { contains: q, mode: 'insensitive' } }, { title: { contains: q, mode: 'insensitive' } }] })
  const where = { projectId, kind: 'document', status: 'active', deletedAt: null, ...(category ? { category } : {}), ...(disciplineId ? { disciplineId } : {}), ...folderWhere(folderId), AND: and }
  const [rows, total] = await Promise.all([
    prisma.document.findMany({
      where,
      select: {
        ...documentSelect,
        category: true,
        description: true,
        latestIssuedRevision: { select: revisionSelect },
        linkedDocument: { select: { id: true, docNumber: true, title: true } },
        task: { select: { id: true, title: true } },
      },
      orderBy: { updatedAt: 'desc' },
      ...toPrismaPage({ page, limit }),
    }),
    prisma.document.count({ where }),
  ])
  const data = rows.map(({ currentGfcRevision: _g, latestRevision: _l, latestIssuedRevision, createdById, ...doc }) => ({
    ...doc,
    current: latestIssuedRevision ? revisionView(latestIssuedRevision) : null,
    actions: documentActions(ctx, { ...doc, createdById }),
  }))
  return { data, meta: pageMeta({ page, limit }, total) }
}

/** Archived records, or records in the Trash, for people who manage them. */
export async function listArchive(req, projectId, { status, q, page, limit }) {
  await assertProject(projectId)
  const ctx = await drawingContext(req, projectId)
  const allowed = status === 'archived' ? ctx.permissions.has(P.archive) : ctx.permissions.has(P.delete) || ctx.permissions.has(P.archive)
  if (!allowed) throw forbidden()
  const and = [disciplineWhere(ctx)]
  if (q) and.push({ OR: [{ docNumber: { contains: q, mode: 'insensitive' } }, { title: { contains: q, mode: 'insensitive' } }] })
  const where = { projectId, status, AND: and }
  const [rows, total] = await Promise.all([
    prisma.document.findMany({
      where,
      select: {
        ...documentSelect,
        category: true,
        archivedAt: true,
        archiveReason: true,
        deletedAt: true,
        deleteReason: true,
        archivedBy: { select: { id: true, name: true } },
        deletedBy: { select: { id: true, name: true } },
        _count: { select: { revisions: true } },
      },
      orderBy: status === 'archived' ? { archivedAt: 'desc' } : { deletedAt: 'desc' },
      ...toPrismaPage({ page, limit }),
    }),
    prisma.document.count({ where }),
  ])
  const data = rows.map(({ currentGfcRevision, latestRevision, createdById: _c, _count, ...doc }) => ({
    ...doc,
    revisionCount: _count.revisions,
    lastRevision: latestRevision ? revisionView(latestRevision) : null,
    wasGfc: Boolean(currentGfcRevision),
    recoverableUntil: recoverableUntil(doc.deletedAt),
    actions: documentActions(ctx, doc),
  }))
  return { data, meta: pageMeta({ page, limit }, total) }
}
