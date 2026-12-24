import { prisma } from '../config/db.js'
import { PRINCIPAL_GRANTED_PERMISSIONS } from '../config/catalogue.js'
import { ADMIN, PRINCIPAL_ADMIN, PROTECTED_ROLE_KEYS } from '../config/systemRoles.js'
import { badRequest, forbidden } from './httpError.js'

/**
 * Rules that separate Principal Admin from Admin. They sit on top of permission checks:
 * a user may hold "users.edit" and still be refused here.
 *
 * - Only a Principal Admin can create, edit, suspend or deactivate a Principal Admin or an Admin,
 *   or give / take away those two roles.
 * - Nobody can suspend, deactivate or demote themselves.
 * - The last active Principal Admin can never be suspended, deactivated or demoted.
 */

/** Role keys ('principal_admin', 'admin') a user holds. */
async function protectedKeysOf(userId) {
  const rows = await prisma.userRole.findMany({
    where: { userId, role: { key: { in: PROTECTED_ROLE_KEYS } } },
    select: { role: { select: { key: true } } },
  })
  return rows.map((row) => row.role.key)
}

export async function isPrincipalAdmin(req) {
  req.adminLevel ??= await protectedKeysOf(req.user.id)
  return req.adminLevel.includes(PRINCIPAL_ADMIN)
}

/** Refuses when the target user is an Admin or Principal Admin and the actor is not a Principal Admin. */
export async function assertCanManageUser(req, targetUserId) {
  const target = await protectedKeysOf(targetUserId)
  if (target.length && !(await isPrincipalAdmin(req))) {
    throw forbidden('Only a Principal Admin can change Admin or Principal Admin accounts')
  }
  return target
}

/** Refuses when roleIds add or remove a protected role and the actor is not a Principal Admin. */
export async function assertCanChangeProtectedRoles(req, beforeRoleIds, afterRoleIds) {
  const changed = [...beforeRoleIds.filter((id) => !afterRoleIds.includes(id)), ...afterRoleIds.filter((id) => !beforeRoleIds.includes(id))]
  if (!changed.length) return
  const touchesProtected = await prisma.role.count({ where: { id: { in: changed }, key: { in: PROTECTED_ROLE_KEYS } } })
  if (touchesProtected && !(await isPrincipalAdmin(req))) {
    throw forbidden('Only a Principal Admin can assign or remove the Admin and Principal Admin roles')
  }
  await assertCanAssignRoles(req, afterRoleIds.filter((id) => !beforeRoleIds.includes(id)))
}

const GRANT_REFUSED = 'Only a Principal Admin can give someone access to manage Google Drive storage'

/** Refuses when permission lists differ on a Principal-only permission and the actor is not a Principal Admin. */
export async function assertCanChangeGrants(req, beforeKeys, afterKeys) {
  const changed = PRINCIPAL_GRANTED_PERMISSIONS.some((key) => beforeKeys.includes(key) !== afterKeys.includes(key))
  if (changed && !(await isPrincipalAdmin(req))) throw forbidden(GRANT_REFUSED)
}

/** Refuses giving someone a role that holds a Principal-only permission, unless a Principal Admin does it. */
export async function assertCanAssignRoles(req, roleIds) {
  const ids = roleIds.filter(Boolean)
  if (!ids.length || (await isPrincipalAdmin(req))) return
  const holds = await prisma.rolePermission.count({ where: { roleId: { in: ids }, permission: { key: { in: PRINCIPAL_GRANTED_PERMISSIONS } } } })
  if (holds) throw forbidden(GRANT_REFUSED)
}

export function assertNotSelf(req, targetUserId, message = 'You cannot change your own account status') {
  if (req.user.id === targetUserId) throw badRequest(message)
}

/** Refuses if the change would leave no active Principal Admin. */
export async function assertPrincipalRemains(targetUserId) {
  const others = await prisma.user.count({
    where: {
      id: { not: targetUserId },
      status: 'active',
      deletedAt: null,
      roles: { some: { role: { key: PRINCIPAL_ADMIN } } },
    },
  })
  if (!others) throw badRequest('There must always be at least one active Principal Admin')
}

export const isProtectedRoleKey = (key) => PROTECTED_ROLE_KEYS.includes(key)
export { ADMIN, PRINCIPAL_ADMIN }
