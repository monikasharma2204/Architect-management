import { PROJECT_ONLY_PERMISSIONS } from '../config/catalogue.js'
import { prisma } from '../config/db.js'
import { forbidden } from './httpError.js'

/**
 * Effective permissions of a user.
 *
 *   global  = permissions of the user's global roles (user_roles)
 *   project = global
 *           + permissions of the user's role on that project (project_members.roleId)
 *           + project-level "allow" overrides
 *           - project-level "deny" overrides   (deny always wins)
 *
 * Permissions of switched-off modules are dropped. Nothing is hardcoded per role:
 * the seeded Principal Admin and Admin roles simply hold every permission.
 * On an archived project only viewing (and restoring, "projects.archive") is allowed.
 * Results are cached on the request object, so many checks cost one query each.
 */

async function loadGlobal(userId) {
  const rows = await prisma.permission.findMany({
    where: {
      module: { isEnabled: true },
      roles: { some: { role: { scope: 'global', users: { some: { userId } } } } },
    },
    select: { key: true },
  })
  // Project-only permissions (e.g. drawings.upload_gfc) never come from a global role.
  return new Set(rows.map((row) => row.key).filter((key) => !PROJECT_ONLY_PERMISSIONS.includes(key)))
}

const READ_ONLY_KEEP = (key) => key.endsWith('.view') || key.endsWith('.view_all') || key === 'projects.archive'

async function loadProject(userId, projectId, global) {
  const project = await prisma.project.findUnique({ where: { id: projectId }, select: { archivedAt: true, deletedAt: true } })
  // Deleted (or unknown) projects grant nothing, even to global roles.
  if (!project || project.deletedAt) return { permissions: new Set(), isMember: false, isArchived: false }
  const { permissions, isMember } = await loadMemberPermissions(userId, projectId, global)
  if (project?.archivedAt) {
    for (const key of [...permissions]) if (!READ_ONLY_KEEP(key)) permissions.delete(key)
  }
  return { permissions, isMember, isArchived: Boolean(project?.archivedAt) }
}

async function loadMemberPermissions(userId, projectId, global) {
  const member = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    select: {
      role: { select: { permissions: { select: { permission: { select: { key: true, module: { select: { isEnabled: true } } } } } } } },
      permissions: { select: { effect: true, permission: { select: { key: true, module: { select: { isEnabled: true } } } } } },
    },
  })

  const result = new Set(global)
  if (!member) return { permissions: result, isMember: false }

  for (const { permission } of member.role?.permissions ?? []) {
    if (permission.module.isEnabled) result.add(permission.key)
  }
  for (const override of member.permissions) {
    if (override.effect === 'allow' && override.permission.module.isEnabled) result.add(override.permission.key)
  }
  for (const override of member.permissions) {
    if (override.effect === 'deny') result.delete(override.permission.key)
  }
  return { permissions: result, isMember: true }
}

export async function getGlobalPermissions(req) {
  req.permissionCache ??= { project: new Map() }
  req.permissionCache.global ??= await loadGlobal(req.user.id)
  return req.permissionCache.global
}

export async function getProjectAccess(req, projectId) {
  const global = await getGlobalPermissions(req)
  if (!req.permissionCache.project.has(projectId)) {
    req.permissionCache.project.set(projectId, await loadProject(req.user.id, projectId, global))
  }
  return req.permissionCache.project.get(projectId)
}

/** True when the user holds `permission`, on `projectId` when given. */
export async function hasPermission(req, permission, projectId) {
  if (!projectId) return (await getGlobalPermissions(req)).has(permission)
  const { permissions } = await getProjectAccess(req, projectId)
  return permissions.has(permission)
}

/**
 * Project ids the user may see: `null` means all (holder of projects.view_all),
 * otherwise the projects they are a member of.
 */
export async function accessibleProjectIds(req) {
  const global = await getGlobalPermissions(req)
  if (global.has('projects.view_all')) return null
  const rows = await prisma.projectMember.findMany({ where: { userId: req.user.id }, select: { projectId: true } })
  return rows.map((row) => row.projectId)
}

/** True when the user holds `permission` globally or on at least one project they belong to. */
export async function hasPermissionAnywhere(req, permission) {
  if ((await getGlobalPermissions(req)).has(permission)) return true
  const rows = await prisma.projectMember.findMany({ where: { userId: req.user.id, project: { deletedAt: null } }, select: { projectId: true } })
  for (const { projectId } of rows) {
    if ((await getProjectAccess(req, projectId)).permissions.has(permission)) return true
  }
  return false
}

/** Throws 403 unless the user holds `permission` (on `projectId` when given). For checks after loading a record. */
export async function requirePermission(req, permission, projectId) {
  if (!(await hasPermission(req, permission, projectId))) throw forbidden()
}

/**
 * Prisma `where` fragment for projects where the user holds `permission`
 * (all accessible projects, or just `projectId`), honouring project-level allow and deny overrides.
 * Used by cross-project views such as the dashboard.
 */
export async function permittedProjectScope(req, permission, projectId) {
  let ids = await accessibleProjectIds(req)
  if (projectId) ids = ids && !ids.includes(projectId) ? [] : [projectId]
  // Cross-project views (dashboard, feeds) leave archived and deleted projects out.
  ids = (
    await prisma.project.findMany({
      where: { deletedAt: null, ...(projectId ? {} : { archivedAt: null }), ...(ids ? { id: { in: ids } } : {}) },
      select: { id: true },
    })
  ).map((p) => p.id)

  const allowed = []
  for (const id of ids) {
    if (await hasPermission(req, permission, id)) allowed.push(id)
  }
  return { projectId: { in: allowed } }
}
