import { prisma } from '../../config/db.js'
import { audit, diff } from '../../lib/activity.js'
import {
  assertCanChangeProtectedRoles,
  assertCanManageUser,
  assertNotSelf,
  assertPrincipalRemains,
  PRINCIPAL_ADMIN,
} from '../../lib/adminGuard.js'
import { badRequest, conflict, forbidden, notFound } from '../../lib/httpError.js'
import { hashPassword } from '../../lib/password.js'
import { pageMeta, toPrismaPage } from '../../lib/pagination.js'
import { hasPermission } from '../../lib/permissions.js'

const userSelect = {
  id: true,
  name: true,
  email: true,
  username: true,
  phone: true,
  designation: true,
  avatarUrl: true,
  attendanceEnabled: true,
  status: true,
  statusReason: true,
  statusChangedAt: true,
  approvedAt: true,
  mustChangePassword: true,
  lockedUntil: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  roles: { select: { role: { select: { id: true, key: true, name: true } } } },
  defaultProjectRole: { select: { id: true, key: true, name: true } },
  createdBy: { select: { id: true, name: true } },
  approvedBy: { select: { id: true, name: true } },
  _count: { select: { memberships: true } },
}

const toUser = ({ roles, _count, lockedUntil, ...user }) => ({
  ...user,
  roles: roles.map((r) => r.role),
  isLocked: Boolean(lockedUntil && lockedUntil > new Date()),
  projectCount: _count.memberships,
})

const AUDITED_FIELDS = ['name', 'email', 'username', 'phone', 'designation', 'avatarUrl', 'defaultProjectRoleId', 'attendanceEnabled']

export async function listUsers({ search, status, roleId, ...page }) {
  const where = {
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(roleId ? { OR: [{ roles: { some: { roleId } } }, { defaultProjectRoleId: roleId }] } : {}),
    ...(search
      ? {
          AND: [
            {
              OR: ['name', 'email', 'username', 'phone'].map((field) => ({ [field]: { contains: search, mode: 'insensitive' } })),
            },
          ],
        }
      : {}),
  }
  const [rows, total, counts] = await Promise.all([
    prisma.user.findMany({ where, select: userSelect, orderBy: { name: 'asc' }, ...toPrismaPage(page) }),
    prisma.user.count({ where }),
    prisma.user.groupBy({ by: ['status'], where: { deletedAt: null }, _count: { _all: true } }),
  ])
  const statusCounts = Object.fromEntries(counts.map((c) => [c.status, c._count._all]))
  return { data: rows.map(toUser), meta: { ...pageMeta(page, total), statusCounts } }
}

export function listUserOptions({ search }) {
  return prisma.user.findMany({
    where: {
      deletedAt: null,
      status: { in: ['active', 'pending', 'invited', 'suspended'] },
      ...(search ? { OR: ['name', 'email', 'username'].map((field) => ({ [field]: { contains: search, mode: 'insensitive' } })) } : {}),
    },
    orderBy: { name: 'asc' },
    take: 50,
    select: { id: true, name: true, email: true, status: true, designation: true, defaultProjectRole: { select: { id: true, name: true } } },
  })
}

async function loadUser(id) {
  const user = await prisma.user.findFirst({ where: { id, deletedAt: null }, select: userSelect })
  if (!user) throw notFound('User not found')
  return user
}

export async function getUser(id) {
  const user = await loadUser(id)
  const memberships = await prisma.projectMember.findMany({
    where: { userId: id, project: { deletedAt: null } },
    select: {
      id: true,
      designation: true,
      project: { select: { id: true, code: true, name: true, status: true, archivedAt: true } },
      role: { select: { id: true, name: true } },
    },
    orderBy: { joinedAt: 'desc' },
  })
  return { ...toUser(user), memberships }
}

async function assertGlobalRoles(roleIds) {
  if (!roleIds.length) return
  const count = await prisma.role.count({ where: { id: { in: roleIds }, scope: 'global' } })
  if (count !== roleIds.length) throw badRequest('One or more roles do not exist or are project roles')
}

async function assertProjectRole(roleId) {
  if (!roleId) return
  const role = await prisma.role.findUnique({ where: { id: roleId } })
  if (!role || role.scope !== 'project') throw badRequest('Default project role must be a project role')
}

/** Friendly message for unique-field clashes instead of a generic 409. */
async function assertUnique({ email, username, phone }, exceptId) {
  const checks = [
    ['email', email, 'This e-mail address is already used by another account'],
    ['username', username, 'This username is already taken'],
    ['phone', phone, 'This mobile number is already used by another account'],
  ]
  for (const [field, value, message] of checks) {
    if (!value) continue
    const clash = await prisma.user.findFirst({ where: { [field]: value, ...(exceptId ? { id: { not: exceptId } } : {}) }, select: { id: true } })
    if (clash) throw conflict(message)
  }
}

export async function createUser(req, { password, roleIds, activate, ...data }) {
  await assertGlobalRoles(roleIds)
  await assertProjectRole(data.defaultProjectRoleId)
  await assertCanChangeProtectedRoles(req, [], roleIds)
  await assertUnique(data)
  if (activate && !(await hasPermission(req, 'users.approve'))) {
    throw forbidden('You can create the account, but another administrator must approve it')
  }

  const now = new Date()
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        ...data,
        passwordHash: await hashPassword(password),
        mustChangePassword: true,
        status: activate ? 'active' : 'pending',
        statusChangedAt: now,
        statusChangedById: req.user.id,
        ...(activate ? { approvedAt: now, approvedById: req.user.id } : {}),
        createdById: req.user.id,
        roles: { create: roleIds.map((roleId) => ({ roleId })) },
      },
      select: userSelect,
    })
    await audit(req, {
      moduleKey: 'users',
      action: 'user_created',
      entityType: 'user',
      entityId: created.id,
      summary: `User added: ${created.name}${activate ? '' : ' (waiting for approval)'}`,
      metadata: { email: created.email, roleIds, status: created.status },
    }, tx)
    return created
  })
  return toUser(user)
}

export async function updateUser(req, id, data) {
  const before = await prisma.user.findFirst({ where: { id, deletedAt: null } })
  if (!before) throw notFound('User not found')
  await assertCanManageUser(req, id)
  await assertProjectRole(data.defaultProjectRoleId)
  await assertUnique(data, id)

  const user = await prisma.user.update({
    where: { id },
    // Changing the sign-in e-mail signs the user out everywhere.
    data: { ...data, ...(data.email && data.email !== before.email ? { tokenVersion: { increment: 1 } } : {}) },
    select: userSelect,
  })
  const changes = diff(before, { ...before, ...data }, AUDITED_FIELDS)
  if (Object.keys(changes).length) {
    await audit(req, { moduleKey: 'users', action: 'user_updated', entityType: 'user', entityId: id, summary: `User updated: ${user.name}`, metadata: { changes } })
  }
  return toUser(user)
}

export async function setUserRoles(req, id, roleIds) {
  const user = await loadUser(id)
  await assertGlobalRoles(roleIds)
  const before = user.roles.map((r) => r.role.id)
  await assertCanChangeProtectedRoles(req, before, roleIds)

  const hadPrincipal = user.roles.some((r) => r.role.key === PRINCIPAL_ADMIN)
  const keepsPrincipal = await prisma.role.count({ where: { id: { in: roleIds }, key: PRINCIPAL_ADMIN } })
  if (hadPrincipal && !keepsPrincipal) {
    assertNotSelf(req, id, 'You cannot remove your own Principal Admin role')
    await assertPrincipalRemains(id)
  }

  await prisma.$transaction(async (tx) => {
    await tx.userRole.deleteMany({ where: { userId: id } })
    await tx.userRole.createMany({ data: roleIds.map((roleId) => ({ userId: id, roleId })) })
    // Role changes take effect on the next request; signing out forces fresh permissions everywhere.
    await tx.user.update({ where: { id }, data: { tokenVersion: { increment: 1 } } })
    await audit(req, { moduleKey: 'users', action: 'user_roles_changed', entityType: 'user', entityId: id, summary: `Roles updated for ${user.name}`, metadata: { from: before, to: roleIds } }, tx)
  })
  return getUser(id)
}

// ── Status changes ──

/** Allowed status changes: from → to, with the permission each needs. */
const TRANSITIONS = {
  approve: { from: ['pending', 'invited'], to: 'active', action: 'user_approved', label: 'approved' },
  suspend: { from: ['active'], to: 'suspended', action: 'user_suspended', label: 'suspended' },
  reactivate: { from: ['suspended', 'deactivated'], to: 'active', action: 'user_reactivated', label: 'reactivated' },
  deactivate: { from: ['pending', 'invited', 'active', 'suspended'], to: 'deactivated', action: 'user_deactivated', label: 'deactivated' },
}

export async function changeStatus(req, id, transition, { reason } = {}) {
  const rule = TRANSITIONS[transition]
  const user = await loadUser(id)
  assertNotSelf(req, id)
  const protectedKeys = await assertCanManageUser(req, id)

  // Reactivating a deactivated account is as strong as deactivating it.
  if (transition === 'reactivate' && user.status === 'deactivated' && !(await hasPermission(req, 'users.deactivate'))) {
    throw forbidden('You need permission to deactivate users to reactivate a deactivated account')
  }
  if (!rule.from.includes(user.status)) {
    throw badRequest(`A ${user.status} account cannot be ${rule.label}`)
  }
  if (rule.to !== 'active' && protectedKeys.includes(PRINCIPAL_ADMIN)) await assertPrincipalRemains(id)

  const now = new Date()
  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.user.update({
      where: { id },
      data: {
        status: rule.to,
        statusReason: rule.to === 'active' ? null : (reason ?? null),
        statusChangedAt: now,
        statusChangedById: req.user.id,
        ...(transition === 'approve' ? { approvedAt: now, approvedById: req.user.id } : {}),
        // Anything other than active signs the user out at once.
        ...(rule.to !== 'active' ? { tokenVersion: { increment: 1 } } : {}),
      },
      select: userSelect,
    })
    await audit(req, {
      moduleKey: 'users',
      action: rule.action,
      entityType: 'user',
      entityId: id,
      summary: `User ${rule.label}: ${user.name}`,
      metadata: { from: user.status, to: rule.to, ...(reason ? { reason } : {}) },
    }, tx)
    return row
  })
  return toUser(updated)
}

/** Sets a temporary password; the user must change it at the next sign-in. Also unlocks the account. */
export async function resetPassword(req, id, { password }) {
  const user = await loadUser(id)
  assertNotSelf(req, id, 'Use "Change password" to change your own password')
  await assertCanManageUser(req, id)
  await prisma.user.update({
    where: { id },
    data: {
      passwordHash: await hashPassword(password),
      mustChangePassword: true,
      failedLoginCount: 0,
      lockedUntil: null,
      tokenVersion: { increment: 1 },
    },
  })
  await audit(req, { moduleKey: 'users', action: 'user_password_reset', entityType: 'user', entityId: id, summary: `Temporary password set for ${user.name}` })
  return toUser(await loadUser(id))
}
