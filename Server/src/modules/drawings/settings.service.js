import { prisma } from '../../config/db.js'
import { env } from '../../config/env.js'
import { ALLOWED_EXTENSIONS, DEFAULT_SETTINGS, DOCUMENT_CATEGORIES, SETTING_KEYS } from '../../config/drawings.js'
import { audit } from '../../lib/activity.js'
import { badRequest, notFound } from '../../lib/httpError.js'

/** Reads one setting, falling back to its default. */
export async function getSetting(key, db = prisma) {
  const row = await db.appSetting.findUnique({ where: { key } })
  return row ? row.value : DEFAULT_SETTINGS[key]
}

/** Upload limit in bytes: the editable setting, never above UPLOAD_MAX_BYTES_CEILING from .env. */
export async function uploadLimit() {
  return Math.min(Number(await getSetting(SETTING_KEYS.uploadMaxBytes)), env.UPLOAD_MAX_BYTES_CEILING)
}

const disciplineSelect = { id: true, key: true, name: true, code: true, sortOrder: true, isActive: true }

/** Everything the drawing screens need to build their forms and filters. */
export async function getDrawingSettings() {
  const [disciplines, designations, issueStatuses, maxBytes, revisionPrefix] = await Promise.all([
    prisma.discipline.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], select: disciplineSelect }),
    prisma.consultantDesignation.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true, description: true, isActive: true, disciplines: { select: { disciplineId: true } } },
    }),
    prisma.drawingIssueStatus.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: { id: true, key: true, name: true, isGfc: true, isSystem: true, selectableByArchitect: true, isActive: true },
    }),
    uploadLimit(),
    getSetting(SETTING_KEYS.revisionPrefix),
  ])
  return {
    disciplines,
    designations: designations.map(({ disciplines: list, ...d }) => ({ ...d, disciplineIds: list.map((x) => x.disciplineId) })),
    issueStatuses,
    documentCategories: DOCUMENT_CATEGORIES,
    allowedExtensions: ALLOWED_EXTENSIONS,
    uploadMaxBytes: maxBytes,
    uploadMaxBytesCeiling: env.UPLOAD_MAX_BYTES_CEILING,
    revisionPrefix,
  }
}

const memberAccessSelect = {
  id: true,
  disciplineAccess: true,
  consultantDesignation: { select: { id: true, name: true } },
  disciplines: { select: { discipline: { select: disciplineSelect } } },
  user: { select: { id: true, name: true } },
}

const toMemberAccess = ({ disciplines, ...m }) => ({ ...m, disciplines: disciplines.map((d) => d.discipline) })

/**
 * Sets a project member's discipline access and consultant designation.
 * "selected" needs at least one discipline; designation must exist and be active.
 */
export async function setMemberDrawingAccess(req, projectId, memberId, { disciplineAccess, disciplineIds, consultantDesignationId }) {
  const member = await prisma.projectMember.findFirst({ where: { id: memberId, projectId }, select: { id: true, user: { select: { name: true } }, project: { select: { archivedAt: true } } } })
  if (!member) throw notFound('Member not found')
  if (member.project.archivedAt) throw badRequest('This project is archived and read-only')

  const ids = [...new Set(disciplineIds)]
  if (disciplineAccess === 'selected' && !ids.length) throw badRequest('Choose at least one discipline, or allow all disciplines')
  const found = await prisma.discipline.count({ where: { id: { in: ids } } })
  if (found !== ids.length) throw badRequest('One of the chosen disciplines does not exist')
  if (consultantDesignationId) {
    const designation = await prisma.consultantDesignation.findFirst({ where: { id: consultantDesignationId, isActive: true } })
    if (!designation) throw badRequest('Choose an active consultant designation')
  }

  const before = toMemberAccess(await prisma.projectMember.findUnique({ where: { id: memberId }, select: memberAccessSelect }))
  const updated = await prisma.$transaction(async (tx) => {
    await tx.projectMemberDiscipline.deleteMany({ where: { projectMemberId: memberId } })
    if (disciplineAccess === 'selected') {
      await tx.projectMemberDiscipline.createMany({ data: ids.map((disciplineId) => ({ projectMemberId: memberId, disciplineId })) })
    }
    const row = await tx.projectMember.update({
      where: { id: memberId },
      data: { disciplineAccess, ...(consultantDesignationId !== undefined ? { consultantDesignationId } : {}) },
      select: memberAccessSelect,
    })
    await audit(req, {
      projectId,
      moduleKey: 'drawings',
      action: 'member_drawing_access_changed',
      entityType: 'project_member',
      entityId: memberId,
      summary: `Drawing access updated for ${member.user.name}`,
      metadata: {
        before: { disciplineAccess: before.disciplineAccess, disciplines: before.disciplines.map((d) => d.key), designation: before.consultantDesignation?.name ?? null },
        after: { disciplineAccess, disciplines: disciplineAccess === 'selected' ? ids : [], designationId: consultantDesignationId ?? null },
      },
    }, tx)
    return row
  })
  return toMemberAccess(updated)
}

export async function getMemberDrawingAccess(projectId, memberId) {
  const member = await prisma.projectMember.findFirst({ where: { id: memberId, projectId }, select: memberAccessSelect })
  if (!member) throw notFound('Member not found')
  return toMemberAccess(member)
}
