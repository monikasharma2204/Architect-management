import { prisma } from '../../config/db.js'
import { audit, diff } from '../../lib/activity.js'
import { assertCanAssignRoles, assertCanChangeGrants } from '../../lib/adminGuard.js'
import { badRequest, conflict, forbidden, notFound } from '../../lib/httpError.js'
import { pageMeta, toPrismaPage } from '../../lib/pagination.js'
import { env } from '../../config/env.js'
import { COVER_MAX_BYTES, COVER_TYPES, PROJECT_TYPES } from '../../config/projects.js'
import { accessibleProjectIds, getGlobalPermissions, hasPermission } from '../../lib/permissions.js'

const projectSelect = {
  id: true,
  code: true,
  name: true,
  description: true,
  type: true,
  clientName: true,
  location: true,
  city: true,
  state: true,
  floors: true,
  status: true,
  health: true,
  startDate: true,
  plannedEndDate: true,
  actualEndDate: true,
  progressPct: true,
  coverDriveFileId: true,
  coverUpdatedAt: true,
  driveFolderId: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: { id: true, name: true } },
  archivedBy: { select: { id: true, name: true } },
  _count: { select: { members: true } },
}

// teamStrength = people assigned to the project (project members).
const toProject = ({ _count, coverUpdatedAt, ...project }) => ({
  ...project,
  isArchived: Boolean(project.archivedAt),
  memberCount: _count.members,
  teamStrength: _count.members,
  hasCover: Boolean(coverUpdatedAt),
  coverVersion: coverUpdatedAt ? coverUpdatedAt.getTime() : null,
})

const AUDITED_FIELDS = ['code', 'name', 'description', 'type', 'clientName', 'location', 'city', 'state', 'floors', 'status', 'health', 'startDate', 'plannedEndDate', 'actualEndDate', 'progressPct']

const DAY_MS = 24 * 60 * 60 * 1000
const today = () => new Date(new Date().toISOString().slice(0, 10))
const NOT_FINISHED = { notIn: ['completed', 'cancelled'] }

/** Prisma filters for the Timeline filter (dates are compared with today's date). */
function timelineWhere(timeline) {
  const now = today()
  switch (timeline) {
    case 'ongoing':
      return { status: NOT_FINISHED, startDate: { lte: now }, OR: [{ plannedEndDate: null }, { plannedEndDate: { gte: now } }] }
    case 'upcoming':
      return { status: NOT_FINISHED, startDate: { gt: now } }
    case 'ending_soon':
      return { status: NOT_FINISHED, plannedEndDate: { gte: now, lte: new Date(now.getTime() + env.DASHBOARD_STARTING_SOON_DAYS * DAY_MS) } }
    case 'overdue':
      return { status: NOT_FINISHED, plannedEndDate: { lt: now } }
    case 'completed':
      return { status: 'completed' }
    default:
      return {}
  }
}

const SORTS = {
  updated: [{ updatedAt: 'desc' }],
  newest: [{ createdAt: 'desc' }],
  name: [{ name: 'asc' }],
  start: [{ startDate: { sort: 'asc', nulls: 'last' } }, { name: 'asc' }],
  end: [{ plannedEndDate: { sort: 'asc', nulls: 'last' } }, { name: 'asc' }],
  progress: [{ progressPct: 'desc' }, { name: 'asc' }],
}

/** Projects the user may see: not deleted, and only their own projects unless they hold projects.view_all. */
async function visibleWhere(req) {
  const ids = await accessibleProjectIds(req)
  return { deletedAt: null, ...(ids ? { id: { in: ids } } : {}) }
}

export async function listProjects(req, { status, search, archived, type, city, timeline, sort, ...page }) {
  const timelineFilter = timelineWhere(timeline)
  const conditions = [
    await visibleWhere(req),
    archived === 'all' ? {} : { archivedAt: archived === 'true' ? { not: null } : null },
    status ? { status } : {},
    type ? { type } : {},
    city ? { city: { equals: city, mode: 'insensitive' } } : {},
    timelineFilter,
    search
      ? { OR: ['name', 'code', 'clientName', 'location', 'city', 'state'].map((field) => ({ [field]: { contains: search, mode: 'insensitive' } })) }
      : {},
  ]
  // Status set by the Timeline filter and the status filter must both hold, so combine with AND.
  const where = { AND: conditions.filter((c) => Object.keys(c).length) }
  const [rows, total] = await Promise.all([
    prisma.project.findMany({ where, select: projectSelect, orderBy: [{ archivedAt: { sort: 'asc', nulls: 'first' } }, ...SORTS[sort]], ...toPrismaPage(page) }),
    prisma.project.count({ where }),
  ])
  return { data: rows.map(toProject), meta: pageMeta(page, total) }
}

/** Counts for the summary cards and the values for the Location filter (current, not archived, projects). */
export async function getSummary(req) {
  const where = { ...(await visibleWhere(req)), archivedAt: null }
  const [total, byType, cities] = await Promise.all([
    prisma.project.count({ where }),
    prisma.project.groupBy({ by: ['type'], where, _count: { _all: true } }),
    prisma.project.findMany({ where: { ...where, city: { not: null } }, distinct: ['city'], select: { city: true, state: true }, orderBy: { city: 'asc' } }),
  ])
  const countOf = (type) => byType.find((row) => row.type === type)?._count._all ?? 0
  return {
    total,
    byType: Object.fromEntries(PROJECT_TYPES.map((type) => [type, countOf(type)])),
    untyped: countOf(null),
    locations: cities.map(({ city, state }) => ({ city, state })),
  }
}

/** Loads a project the user may see, or 404 (never reveals projects the user cannot access). */
async function loadProject(req, projectId) {
  const ids = await accessibleProjectIds(req)
  if (ids && !ids.includes(projectId)) throw notFound('Project not found')
  const project = await prisma.project.findFirst({ where: { id: projectId, deletedAt: null }, select: projectSelect })
  if (!project) throw notFound('Project not found')
  return project
}

export const getProject = async (req, projectId) => toProject(await loadProject(req, projectId))

async function assertCodeFree(code, exceptId) {
  if (!code) return
  const clash = await prisma.project.findFirst({ where: { code, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } })
  if (clash) throw conflict(`Project code ${code} is already used`)
}

/** Checks the team chosen in the Create Project form and fills in each person's default project role. */
async function resolveTeam(req, members) {
  if (!members.length) return []
  if (!(await getGlobalPermissions(req)).has('projects.manage_members')) {
    throw forbidden('You can create the project, but you do not have permission to assign its team')
  }
  const users = await prisma.user.findMany({
    where: { id: { in: members.map((m) => m.userId) }, deletedAt: null },
    select: { id: true, name: true, status: true, defaultProjectRoleId: true },
  })
  const team = []
  for (const member of members) {
    const user = users.find((u) => u.id === member.userId)
    if (!user) throw badRequest('One of the selected people no longer exists')
    if (user.status === 'deactivated') throw badRequest(`${user.name} is deactivated and cannot be added to projects`)
    const roleId = member.roleId === undefined ? user.defaultProjectRoleId : member.roleId
    const disciplineAccess = await assertProjectRole(roleId)
    await assertCanAssignRoles(req, [roleId])
    team.push({ userId: user.id, roleId: roleId ?? null, disciplineAccess })
  }
  return team
}

export async function createProject(req, { members, ...data }) {
  await assertCodeFree(data.code)
  const team = await resolveTeam(req, members)
  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({ data: { ...data, createdById: req.user.id }, select: projectSelect })
    // The creator is always a member so the project stays visible to them.
    const rows = team.some((m) => m.userId === req.user.id) ? team : [{ userId: req.user.id, roleId: null }, ...team]
    await tx.projectMember.createMany({ data: rows.map((m) => ({ ...m, projectId: created.id })) })
    await audit(req, { projectId: created.id, moduleKey: 'projects', action: 'project_created', entityType: 'project', entityId: created.id, summary: `Project created: ${created.name}`, metadata: { code: created.code, teamSize: rows.length } }, tx)
    return created
  })
  return getProject(req, project.id)
}

/**
 * Soft-deletes a project: it leaves every list, page and permission check, and its code becomes free
 * for reuse. Records stay in the database (with deletedAt) for the audit trail.
 */
export async function deleteProject(req, projectId, confirmCode) {
  const project = await loadProject(req, projectId)
  if (confirmCode.toUpperCase() !== project.code) throw badRequest('The project code does not match')
  const deletedAt = new Date()
  await prisma.$transaction(async (tx) => {
    await tx.projectCover.deleteMany({ where: { projectId } })
    await tx.project.update({
      where: { id: projectId },
      data: { deletedAt, coverUpdatedAt: null, code: `${project.code}~deleted-${deletedAt.getTime()}` },
    })
    await audit(req, {
      projectId,
      moduleKey: 'projects',
      action: 'project_deleted',
      entityType: 'project',
      entityId: projectId,
      summary: `Project deleted: ${project.name} (${project.code})`,
      metadata: { code: project.code, name: project.name, teamStrength: project._count.members },
    }, tx)
  })
}

// ── Cover image ──

export async function getCover(req, projectId) {
  await loadProject(req, projectId)
  const cover = await prisma.projectCover.findUnique({ where: { projectId } })
  if (!cover) throw notFound('This project has no cover image')
  return cover
}

/** Stores the cover image in PostgreSQL. `body` is the raw image (Buffer). */
export async function setCover(req, projectId, mimeType, body) {
  const project = await loadProject(req, projectId)
  await assertWritable(project)
  if (!COVER_TYPES.includes(mimeType)) throw badRequest('Use a JPG, PNG or WebP image')
  if (!Buffer.isBuffer(body) || !body.length) throw badRequest('Choose an image to upload')
  if (body.length > COVER_MAX_BYTES) throw badRequest('The image is too large (3 MB at most)')
  await prisma.$transaction(async (tx) => {
    await tx.projectCover.upsert({
      where: { projectId },
      create: { projectId, mimeType, size: body.length, data: body },
      update: { mimeType, size: body.length, data: body },
    })
    await tx.project.update({ where: { id: projectId }, data: { coverUpdatedAt: new Date() } })
    await audit(req, { projectId, moduleKey: 'projects', action: 'project_cover_updated', entityType: 'project', entityId: projectId, summary: `Cover image updated: ${project.name}`, metadata: { size: body.length, mimeType } }, tx)
  })
  return getProject(req, projectId)
}

export async function removeCover(req, projectId) {
  const project = await loadProject(req, projectId)
  await assertWritable(project)
  await prisma.$transaction(async (tx) => {
    await tx.projectCover.deleteMany({ where: { projectId } })
    await tx.project.update({ where: { id: projectId }, data: { coverUpdatedAt: null } })
    await audit(req, { projectId, moduleKey: 'projects', action: 'project_cover_removed', entityType: 'project', entityId: projectId, summary: `Cover image removed: ${project.name}` }, tx)
  })
  return getProject(req, projectId)
}

export async function updateProject(req, projectId, data) {
  const before = await loadProject(req, projectId)
  if (before.archivedAt) throw badRequest('Restore this project before editing it')
  await assertCodeFree(data.code, projectId)
  const after = { ...before, ...data }
  if (after.startDate && after.plannedEndDate && after.plannedEndDate < after.startDate) {
    throw badRequest('Planned end date must be on or after the start date')
  }
  const project = await prisma.project.update({ where: { id: projectId }, data, select: projectSelect })
  const changes = diff(before, after, AUDITED_FIELDS)
  if (Object.keys(changes).length) {
    await audit(req, { projectId, moduleKey: 'projects', action: 'project_updated', entityType: 'project', entityId: projectId, summary: `Project updated: ${project.name}`, metadata: { changes } })
  }
  return toProject(project)
}

/** Archived projects stay visible but become read-only and leave the dashboard. */
export async function setArchived(req, projectId, archive, reason) {
  const project = await loadProject(req, projectId)
  if (archive === Boolean(project.archivedAt)) throw badRequest(archive ? 'This project is already archived' : 'This project is not archived')
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.project.update({
      where: { id: projectId },
      data: archive ? { archivedAt: new Date(), archivedById: req.user.id } : { archivedAt: null, archivedById: null },
      select: projectSelect,
    })
    await audit(req, {
      projectId,
      moduleKey: 'projects',
      action: archive ? 'project_archived' : 'project_restored',
      entityType: 'project',
      entityId: projectId,
      summary: `Project ${archive ? 'archived' : 'restored'}: ${project.name}`,
      metadata: reason ? { reason } : undefined,
    }, tx)
    return row
  })
  return toProject(updated)
}

// ── Members ──

const memberSelect = {
  id: true,
  designation: true,
  disciplineAccess: true,
  consultantDesignation: { select: { id: true, name: true } },
  disciplines: { select: { discipline: { select: { id: true, key: true, name: true, code: true } } } },
  joinedAt: true,
  user: { select: { id: true, name: true, email: true, avatarUrl: true, status: true } },
  role: { select: { id: true, key: true, name: true } },
  permissions: { select: { effect: true, permission: { select: { key: true } } } },
}

const toMember = ({ permissions, disciplines, ...member }) => ({
  ...member,
  disciplines: disciplines.map((d) => d.discipline),
  overrides: permissions.map((p) => ({ permissionKey: p.permission.key, effect: p.effect })),
})

/** Checks the role is a project role and returns the discipline access its new members start with. */
async function assertProjectRole(roleId) {
  if (!roleId) return 'all'
  const role = await prisma.role.findUnique({ where: { id: roleId } })
  if (!role || role.scope !== 'project') throw badRequest('Role must be a project role')
  return role.defaultDisciplineAccess
}

async function assertWritable(project) {
  if (project.archivedAt) throw badRequest('This project is archived and read-only')
}

export async function listMembers(req, projectId) {
  await loadProject(req, projectId)
  const rows = await prisma.projectMember.findMany({ where: { projectId }, select: memberSelect, orderBy: { joinedAt: 'asc' } })
  const members = rows.map(toMember)
  if (await hasPermission(req, 'projects.manage_members', projectId)) return members
  // Others see who is on the team, not their e-mail addresses or permission adjustments.
  return members.map(({ overrides: _overrides, ...m }) => ({ ...m, overrides: [], user: { ...m.user, email: null } }))
}

export async function addMember(req, projectId, data) {
  const project = await loadProject(req, projectId)
  await assertWritable(project)
  const user = await prisma.user.findFirst({ where: { id: data.userId, deletedAt: null } })
  if (!user) throw badRequest('User not found')
  if (user.status === 'deactivated') throw badRequest('Deactivated users cannot be added to projects')
  const exists = await prisma.projectMember.findUnique({ where: { projectId_userId: { projectId, userId: data.userId } } })
  if (exists) throw conflict(`${user.name} is already on this project`)

  const roleId = data.roleId === undefined ? user.defaultProjectRoleId : data.roleId
  const disciplineAccess = await assertProjectRole(roleId)
  await assertCanAssignRoles(req, [roleId])
  const member = await prisma.projectMember.create({ data: { ...data, roleId, projectId, disciplineAccess }, select: memberSelect })
  await audit(req, { projectId, moduleKey: 'projects', action: 'member_added', entityType: 'project_member', entityId: member.id, summary: `${member.user.name} added to ${project.name}${member.role ? ` as ${member.role.name}` : ''}`, metadata: { userId: user.id, roleId } })
  return toMember(member)
}

async function getMember(projectId, memberId) {
  const member = await prisma.projectMember.findFirst({ where: { id: memberId, projectId }, select: memberSelect })
  if (!member) throw notFound('Member not found')
  return member
}

export async function updateMember(req, projectId, memberId, data) {
  const project = await loadProject(req, projectId)
  await assertWritable(project)
  const before = await getMember(projectId, memberId)
  await assertProjectRole(data.roleId)
  if (data.roleId !== before.role?.id) await assertCanAssignRoles(req, [data.roleId])
  const member = await prisma.projectMember.update({ where: { id: memberId }, data, select: memberSelect })
  await audit(req, {
    projectId,
    moduleKey: 'projects',
    action: 'member_updated',
    entityType: 'project_member',
    entityId: memberId,
    summary: `${member.user.name}'s project role updated`,
    metadata: { role: { from: before.role?.name ?? null, to: member.role?.name ?? null }, designation: { from: before.designation, to: member.designation } },
  })
  return toMember(member)
}

export async function removeMember(req, projectId, memberId) {
  const project = await loadProject(req, projectId)
  await assertWritable(project)
  const member = await getMember(projectId, memberId)
  await prisma.$transaction(async (tx) => {
    await tx.projectMember.delete({ where: { id: memberId } })
    await audit(req, { projectId, moduleKey: 'projects', action: 'member_removed', entityType: 'project_member', entityId: memberId, summary: `${member.user.name} removed from ${project.name}`, metadata: { userId: member.user.id } }, tx)
  })
}

/** Replaces the member's project-level allow/deny overrides. */
export async function setMemberOverrides(req, projectId, memberId, overrides) {
  const project = await loadProject(req, projectId)
  await assertWritable(project)
  const member = await getMember(projectId, memberId)
  const keys = [...new Set(overrides.map((o) => o.permissionKey))]
  if (keys.length !== overrides.length) throw badRequest('Each permission can appear only once')
  const permissions = await prisma.permission.findMany({ where: { key: { in: keys } }, select: { id: true, key: true } })
  const unknown = keys.filter((key) => !permissions.some((p) => p.key === key))
  if (unknown.length) throw badRequest('Unknown permission keys', unknown)
  // Compared with their effect, so turning an "allow" into a "deny" counts as a change too.
  const current = toMember(member).overrides
  const allowed = (list) => list.filter((o) => o.effect === 'allow').map((o) => o.permissionKey)
  const denied = (list) => list.filter((o) => o.effect === 'deny').map((o) => o.permissionKey)
  await assertCanChangeGrants(req, allowed(current), allowed(overrides))
  await assertCanChangeGrants(req, denied(current), denied(overrides))

  await prisma.$transaction(async (tx) => {
    await tx.projectMemberPermission.deleteMany({ where: { projectMemberId: memberId } })
    await tx.projectMemberPermission.createMany({
      data: overrides.map((o) => ({
        projectMemberId: memberId,
        permissionId: permissions.find((p) => p.key === o.permissionKey).id,
        effect: o.effect,
      })),
    })
    await audit(req, { projectId, moduleKey: 'projects', action: 'member_permissions_changed', entityType: 'project_member', entityId: memberId, summary: `Project permissions updated for ${member.user.name}`, metadata: { overrides } }, tx)
  })
  return toMember(await getMember(projectId, memberId))
}
