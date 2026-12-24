import { prisma } from '../../config/db.js'

export const SELF = 'manpower.attendance_self'

/** What memberEligible() needs from a project_members row. */
export const eligibilitySelect = {
  role: { select: { permissions: { where: { permission: { key: SELF } }, select: { permissionId: true } } } },
  permissions: { where: { permission: { key: SELF } }, select: { effect: true } },
}

/** Projects where work happens; attendance cannot be marked on the others. */
export const OPEN_PROJECT = { deletedAt: null, archivedAt: null, status: { notIn: ['completed', 'cancelled'] } }

export const moduleEnabled = async () => Boolean(await prisma.appModule.findFirst({ where: { key: 'manpower', isEnabled: true }, select: { id: true } }))

/**
 * Whether a person marks attendance on a project. An administrator's setting on the account decides;
 * without one, the project role (or a project-level "allow") does. A project-level "deny" always wins.
 */
export function memberEligible(member, attendanceEnabled) {
  if (attendanceEnabled === false) return false
  if (member.permissions.some((o) => o.effect === 'deny')) return false
  if (attendanceEnabled === true) return true
  return Boolean(member.role?.permissions.length) || member.permissions.some((o) => o.effect === 'allow')
}

/**
 * { eligible, projects } for one person. `eligible` stays true for someone set to mark attendance who has
 * no open project yet, so the app can tell them to ask their administrator.
 */
export async function attendanceAccess(userId) {
  const [enabled, user] = await Promise.all([
    moduleEnabled(),
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        attendanceEnabled: true,
        memberships: {
          where: { project: OPEN_PROJECT },
          select: { ...eligibilitySelect, project: { select: { id: true, code: true, name: true, location: true, city: true } } },
          orderBy: { project: { name: 'asc' } },
        },
      },
    }),
  ])
  if (!enabled) return { eligible: false, projects: [] }
  const projects = user.memberships.filter((m) => memberEligible(m, user.attendanceEnabled)).map((m) => m.project)
  return { eligible: projects.length > 0 || user.attendanceEnabled === true, projects }
}
