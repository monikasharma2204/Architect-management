import { prisma } from '../../config/db.js'
import { audit } from '../../lib/activity.js'
import { badRequest, forbidden, HttpError, notFound } from '../../lib/httpError.js'
import { pageMeta, toPrismaPage } from '../../lib/pagination.js'
import { drawingContext } from './drawings.access.js'
import { canOpenFile, canSeeDocument, P } from './drawings.policy.js'

/**
 * Transmittals: a record of which exact drawing versions were issued to whom, when and why.
 *
 * - Holders of drawings.transmit create, issue and cancel them (Architect, Admin, Principal Admin).
 * - Each line points at one exact revision. Only a current GFC revision can be sent "for
 *   construction"; other purposes may send the latest issued version.
 * - Once issued, a transmittal cannot be edited: it is cancelled with a reason instead, and its
 *   drawings cannot be moved to the Trash (see lifecycle.service.js).
 * - Recipients who are project members see the transmittals sent to them.
 */
const MODULE = 'drawings'
export const PURPOSES = ['for_construction', 'for_information', 'for_approval', 'for_coordination', 'for_tender', 'for_record']

const select = {
  id: true,
  number: true,
  subject: true,
  purpose: true,
  remarks: true,
  status: true,
  issuedAt: true,
  cancelReason: true,
  createdAt: true,
  issuedBy: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
  recipients: { select: { id: true, name: true, company: true, acknowledgedAt: true, user: { select: { id: true, name: true } } } },
  items: {
    orderBy: { document: { docNumberKey: 'asc' } },
    select: {
      id: true,
      copies: true,
      document: { select: { id: true, docNumber: true, title: true, kind: true, status: true, disciplineId: true, currentGfcRevisionId: true, latestIssuedRevisionId: true, createdById: true, discipline: { select: { name: true } } } },
      revision: { select: { id: true, revisionLabel: true, status: true, uploadedById: true, driveFileId: true, issueStatus: { select: { name: true } } } },
    },
  },
}

async function context(req, projectId) {
  const project = await prisma.project.findFirst({ where: { id: projectId, deletedAt: null }, select: { id: true, code: true, archivedAt: true } })
  if (!project) throw notFound('Project not found')
  return { project, ctx: await drawingContext(req, projectId) }
}

/** Shapes a transmittal for this person: file buttons only where they may open the file. */
function view(ctx, row) {
  return {
    ...row,
    items: row.items.map(({ document, revision, ...item }) => {
      const { driveFileId, ...rev } = revision
      return {
        ...item,
        document: { id: document.id, docNumber: document.docNumber, title: document.title, discipline: document.discipline?.name ?? null },
        revision: { ...rev, isCurrentGfc: revision.id === document.currentGfcRevisionId, canOpen: canOpenFile(ctx, document, revision) },
      }
    }),
    canManage: ctx.permissions.has(P.transmit),
  }
}

export async function listTransmittals(req, projectId, { status, page, limit }) {
  const { ctx } = await context(req, projectId)
  const manager = ctx.permissions.has(P.transmit)
  if (!manager && !ctx.permissions.has(P.view)) throw forbidden()
  const where = {
    projectId,
    ...(status ? { status } : {}),
    // Others only see issued transmittals addressed to them.
    ...(manager ? {} : { status: 'issued', recipients: { some: { userId: req.user.id } } }),
  }
  const [rows, total] = await Promise.all([
    prisma.transmittal.findMany({ where, select, orderBy: [{ issuedAt: { sort: 'desc', nulls: 'first' } }, { createdAt: 'desc' }], ...toPrismaPage({ page, limit }) }),
    prisma.transmittal.count({ where }),
  ])
  return { data: rows.map((row) => view(ctx, row)), meta: pageMeta({ page, limit }, total) }
}

export async function getTransmittal(req, transmittalId) {
  const row = await prisma.transmittal.findUnique({ where: { id: transmittalId }, select: { ...select, projectId: true } })
  if (!row) throw notFound('Transmittal not found')
  const { ctx } = await context(req, row.projectId)
  const recipient = row.recipients.some((r) => r.user?.id === req.user.id)
  if (!ctx.permissions.has(P.transmit) && !(recipient && row.status === 'issued' && ctx.permissions.has(P.view))) throw notFound('Transmittal not found')
  return view(ctx, row)
}

/** Validates the lines and recipients, and resolves each line to an exact revision. */
async function resolve(req, ctx, projectId, { purpose, items, recipients }) {
  const ids = [...new Set(items.map((i) => i.documentId))]
  if (ids.length !== items.length) throw badRequest('Each drawing can be listed only once.')
  const documents = await prisma.document.findMany({
    where: { id: { in: ids }, projectId, kind: 'drawing', status: 'active' },
    select: { id: true, kind: true, status: true, docNumber: true, title: true, disciplineId: true, currentGfcRevisionId: true, latestIssuedRevisionId: true, createdById: true },
  })
  const lines = []
  for (const item of items) {
    const document = documents.find((d) => d.id === item.documentId)
    if (!document || !canSeeDocument(ctx, document, { uploadedByMe: document.createdById === req.user.id })) throw badRequest('One of the drawings is no longer available. Please reload.')
    const revisionId = item.revisionId ?? (purpose === 'for_construction' ? document.currentGfcRevisionId : document.latestIssuedRevisionId)
    if (!revisionId) throw badRequest(`${document.docNumber} has no ${purpose === 'for_construction' ? 'GFC' : 'issued'} version to send.`)
    if (purpose === 'for_construction' && revisionId !== document.currentGfcRevisionId) {
      throw badRequest(`Only the current GFC version of ${document.docNumber} can be sent for construction.`)
    }
    if (revisionId !== document.currentGfcRevisionId && revisionId !== document.latestIssuedRevisionId) {
      throw badRequest(`Choose the current version of ${document.docNumber}.`)
    }
    lines.push({ documentId: document.id, revisionId, copies: item.copies ?? 1 })
  }

  const userIds = recipients.filter((r) => r.userId).map((r) => r.userId)
  if (userIds.length) {
    const members = await prisma.projectMember.findMany({ where: { projectId, userId: { in: userIds } }, select: { userId: true } })
    if (members.length !== new Set(userIds).size) throw badRequest('Recipients from the app must be members of this project.')
  }
  const people = recipients.map((r) => (r.userId ? { userId: r.userId } : { name: r.name, company: r.company || null }))
  return { lines, people }
}

export async function createTransmittal(req, projectId, body) {
  const { project, ctx } = await context(req, projectId)
  if (!ctx.permissions.has(P.transmit)) throw forbidden('You cannot create transmittals.')
  if (project.archivedAt) throw badRequest('This project is archived.')
  const { lines, people } = await resolve(req, ctx, projectId, body)

  const id = await prisma.$transaction(async (tx) => {
    const created = await tx.transmittal.create({
      data: {
        projectId,
        subject: body.subject,
        purpose: body.purpose,
        remarks: body.remarks || null,
        createdById: req.user.id,
        items: { create: lines },
        recipients: { create: people },
      },
      select: { id: true },
    })
    await audit(req, { projectId, moduleKey: MODULE, action: 'transmittal.created', entityType: 'transmittal', entityId: created.id, summary: `Transmittal draft: ${body.subject}` }, tx)
    return created.id
  })
  if (body.issue) return issueTransmittal(req, id)
  return getTransmittal(req, id)
}

/** Gives the next number (TR-<project code>-0001) and freezes the transmittal. */
export async function issueTransmittal(req, transmittalId) {
  const row = await prisma.transmittal.findUnique({ where: { id: transmittalId }, select: { id: true, projectId: true, status: true, subject: true, purpose: true, items: { select: { documentId: true, revisionId: true } } } })
  if (!row) throw notFound('Transmittal not found')
  const { project, ctx } = await context(req, row.projectId)
  if (!ctx.permissions.has(P.transmit)) throw notFound('Transmittal not found')
  if (row.status !== 'draft') throw badRequest('Only a draft can be issued.')
  if (!row.items.length) throw badRequest('Add at least one drawing.')

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`transmittal:${row.projectId}`}))`
    // The versions must still be current when the transmittal is issued.
    const documents = await tx.document.findMany({
      where: { id: { in: row.items.map((i) => i.documentId) } },
      select: { id: true, docNumber: true, status: true, currentGfcRevisionId: true, latestIssuedRevisionId: true },
    })
    for (const item of row.items) {
      const document = documents.find((d) => d.id === item.documentId)
      const current = row.purpose === 'for_construction' ? document?.currentGfcRevisionId : [document?.currentGfcRevisionId, document?.latestIssuedRevisionId]
      const stillCurrent = Array.isArray(current) ? current.includes(item.revisionId) : current === item.revisionId
      if (!document || document.status !== 'active' || !stillCurrent) {
        throw new HttpError(409, 'REVISION_OUTDATED', `${document?.docNumber ?? 'A drawing'} has a newer version since this draft was made. Update the draft before issuing.`)
      }
    }
    const last = await tx.transmittal.aggregate({ where: { projectId: row.projectId }, _max: { seq: true } })
    const seq = (last._max.seq ?? 0) + 1
    const number = `TR-${project.code}-${String(seq).padStart(4, '0')}`
    const moved = await tx.transmittal.updateMany({
      where: { id: row.id, status: 'draft' },
      data: { status: 'issued', seq, number, issuedAt: new Date(), issuedById: req.user.id },
    })
    if (!moved.count) throw badRequest('This transmittal was just issued by someone else.')
    await audit(req, { projectId: row.projectId, moduleKey: MODULE, action: 'transmittal.issued', entityType: 'transmittal', entityId: row.id, summary: `${number} issued: ${row.subject}` }, tx)
  })
  return getTransmittal(req, transmittalId)
}

/** Cancels a draft or an issued transmittal (kept on record, with the reason). */
export async function cancelTransmittal(req, transmittalId, { reason }) {
  const row = await prisma.transmittal.findUnique({ where: { id: transmittalId }, select: { id: true, projectId: true, status: true, number: true, subject: true } })
  if (!row) throw notFound('Transmittal not found')
  const { ctx } = await context(req, row.projectId)
  if (!ctx.permissions.has(P.transmit)) throw notFound('Transmittal not found')
  if (row.status === 'cancelled') throw badRequest('This transmittal is already cancelled.')
  await prisma.$transaction(async (tx) => {
    await tx.transmittal.update({ where: { id: row.id }, data: { status: 'cancelled', cancelReason: reason } })
    await audit(req, { projectId: row.projectId, moduleKey: MODULE, action: 'transmittal.cancelled', entityType: 'transmittal', entityId: row.id, summary: `${row.number ?? 'Draft'} cancelled: ${reason}` }, tx)
  })
  return getTransmittal(req, transmittalId)
}

/** A recipient confirms they received it. */
export async function acknowledgeTransmittal(req, transmittalId) {
  const row = await prisma.transmittal.findUnique({ where: { id: transmittalId }, select: { id: true, status: true } })
  if (!row || row.status !== 'issued') throw notFound('Transmittal not found')
  const updated = await prisma.transmittalRecipient.updateMany({ where: { transmittalId, userId: req.user.id, acknowledgedAt: null }, data: { acknowledgedAt: new Date() } })
  if (!updated.count) {
    const mine = await prisma.transmittalRecipient.findFirst({ where: { transmittalId, userId: req.user.id }, select: { id: true } })
    if (!mine) throw notFound('Transmittal not found')
  }
  return getTransmittal(req, transmittalId)
}
