import { PORTAL_KEYS } from '../config/portals.js'
import { prisma } from '../config/db.js'

/**
 * Login portals an account belongs to: from its company-wide roles and its role on each project.
 * The default project role counts only while the person is on no project. A portal decides which
 * screens open; it never grants a permission.
 */
export async function portalsOf(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      roles: { select: { role: { select: { portal: true } } } },
      memberships: { where: { project: { deletedAt: null } }, select: { role: { select: { portal: true } } } },
      defaultProjectRole: { select: { portal: true } },
    },
  })
  const found = new Set([...user.roles, ...user.memberships].map((row) => row.role?.portal).filter(Boolean))
  if (!found.size && user.defaultProjectRole) found.add(user.defaultProjectRole.portal)
  return PORTAL_KEYS.filter((key) => found.has(key))
}
