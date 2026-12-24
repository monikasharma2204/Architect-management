import { prisma } from '../../config/db.js'
import { audit } from '../../lib/activity.js'
import { assertCanChangeGrants, isPrincipalAdmin, isProtectedRoleKey, PRINCIPAL_ADMIN } from '../../lib/adminGuard.js'
import { PROJECT_ONLY_PERMISSIONS } from '../../config/catalogue.js'
import { SYSTEM_ROLES } from '../../config/systemRoles.js'
import { badRequest, conflict, forbidden, notFound } from '../../lib/httpError.js'

const roleSelect = {
  id: true,
  key: true,
  name: true,
  description: true,
  scope: true,
  portal: true,
  isSystem: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { users: true, members: true, defaultFor: true } },
  permissions: { select: { permission: { select: { key: true } } } },
}

const toRole = ({ permissions, _count, ...role }) => ({
  ...role,
  userCount: _count.users,
  memberCount: _count.members,
  defaultForCount: _count.defaultFor,
  permissionKeys: permissions.map((p) => p.permission.key).sort(),
  isLocked: role.key === PRINCIPAL_ADMIN, // permissions always "all"
  isProtected: isProtectedRoleKey(role.key), // only a Principal Admin may change or assign it
})

export async function listRoles({ scope } = {}) {
  const roles = await prisma.role.findMany({
    where: scope ? { scope } : {},
    orderBy: [{ scope: 'asc' }, { name: 'asc' }],
    select: roleSelect,
  })
  // Built-in roles first, in their defined order (Principal Admin, Admin, …), then custom roles by name.
  const rank = (role) => {
    const index = SYSTEM_ROLES.findIndex((r) => r.key === role.key)
    return index === -1 ? SYSTEM_ROLES.length : index
  }
  return roles.sort((a, b) => rank(a) - rank(b)).map(toRole)
}

async function loadRole(id) {
  const role = await prisma.role.findUnique({ where: { id } })
  if (!role) throw notFound('Role not found')
  return role
}

async function assertCanEditRole(req, role) {
  if (isProtectedRoleKey(role.key) && !(await isPrincipalAdmin(req))) {
    throw forbidden('Only a Principal Admin can change this role')
  }
}

async function resolvePermissions(keys) {
  const unique = [...new Set(keys)]
  const permissions = await prisma.permission.findMany({ where: { key: { in: unique } }, select: { id: true, key: true } })
  const unknown = unique.filter((key) => !permissions.some((p) => p.key === key))
  if (unknown.length) throw badRequest('Unknown permission keys', unknown)
  return permissions
}

/** Some permissions only make sense on a project (e.g. "uploads go live as GFC"). */
function assertScopeAllows(scope, keys) {
  const projectOnly = keys.filter((key) => PROJECT_ONLY_PERMISSIONS.includes(key))
  if (scope === 'global' && projectOnly.length) {
    throw badRequest('These permissions can only be given to project roles', projectOnly)
  }
}

async function assertNameFree(name, exceptId) {
  const clash = await prisma.role.findFirst({ where: { name: { equals: name, mode: 'insensitive' }, ...(exceptId ? { id: { not: exceptId } } : {}) } })
  if (clash) throw conflict('A role with this name already exists')
}

export async function createRole(req, { permissionKeys, ...data }) {
  await assertNameFree(data.name)
  assertScopeAllows(data.scope ?? 'global', permissionKeys)
  await assertCanChangeGrants(req, [], permissionKeys)
  const permissions = await resolvePermissions(permissionKeys)
  const role = await prisma.$transaction(async (tx) => {
    const row = await tx.role.create({
      data: { ...data, portal: data.portal ?? (data.scope === 'global' ? 'admin' : 'site_team'), createdById: req.user.id, permissions: { create: permissions.map((p) => ({ permissionId: p.id })) } },
      select: roleSelect,
    })
    await audit(req, { moduleKey: 'roles', action: 'role_created', entityType: 'role', entityId: row.id, summary: `Role created: ${row.name}`, metadata: { scope: row.scope, permissionKeys } }, tx)
    return row
  })
  return toRole(role)
}

export async function updateRole(req, id, data) {
  const role = await loadRole(id)
  await assertCanEditRole(req, role)
  if (data.name && role.isSystem && data.name !== role.name) throw badRequest('Built-in roles cannot be renamed')
  if (data.portal && role.isSystem && data.portal !== role.portal) throw badRequest('Built-in roles keep their login portal')
  if (data.name) await assertNameFree(data.name, id)
  const updated = await prisma.role.update({ where: { id }, data, select: roleSelect })
  await audit(req, { moduleKey: 'roles', action: 'role_updated', entityType: 'role', entityId: id, summary: `Role updated: ${updated.name}`, metadata: data })
  return toRole(updated)
}

export async function deleteRole(req, id) {
  const role = await prisma.role.findUnique({ where: { id }, select: roleSelect })
  if (!role) throw notFound('Role not found')
  if (role.isSystem) throw badRequest('Built-in roles cannot be deleted')
  if (role._count.users || role._count.members) {
    throw badRequest(`This role is still assigned (${role._count.users + role._count.members}). Reassign those users first.`)
  }
  await prisma.$transaction(async (tx) => {
    await tx.role.delete({ where: { id } })
    await audit(req, { moduleKey: 'roles', action: 'role_deleted', entityType: 'role', entityId: id, summary: `Role deleted: ${role.name}` }, tx)
  })
}

/** Replaces the role's permissions with exactly `permissionKeys`. */
export async function setRolePermissions(req, id, permissionKeys) {
  const role = await loadRole(id)
  if (role.key === PRINCIPAL_ADMIN) throw badRequest('Principal Admin always has every permission')
  await assertCanEditRole(req, role)
  assertScopeAllows(role.scope, permissionKeys)
  const permissions = await resolvePermissions(permissionKeys)

  const before = (await prisma.rolePermission.findMany({ where: { roleId: id }, select: { permission: { select: { key: true } } } })).map((r) => r.permission.key)
  const after = permissions.map((p) => p.key)
  await assertCanChangeGrants(req, before, after)
  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId: id } })
    await tx.rolePermission.createMany({ data: permissions.map((p) => ({ roleId: id, permissionId: p.id })) })
    await audit(req, {
      moduleKey: 'roles',
      action: 'role_permissions_changed',
      entityType: 'role',
      entityId: id,
      summary: `Permissions updated for role ${role.name}`,
      metadata: { added: after.filter((k) => !before.includes(k)), removed: before.filter((k) => !after.includes(k)) },
    }, tx)
  })
  return toRole(await prisma.role.findUnique({ where: { id }, select: roleSelect }))
}
