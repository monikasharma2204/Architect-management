import { prisma } from '../../config/db.js'
import { logActivity } from '../../lib/activity.js'
import { isPrincipalAdmin } from '../../lib/adminGuard.js'
import { HttpError, badRequest, unauthorized } from '../../lib/httpError.js'
import { checkPassword, hashPassword } from '../../lib/password.js'
import { portalsOf } from '../../lib/portals.js'
import { portalLabel } from '../../config/portals.js'
import { attendanceAccess } from '../attendance/attendance.eligibility.js'
import { getGlobalPermissions, getProjectAccess } from '../../lib/permissions.js'
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../lib/tokens.js'

const MAX_FAILED_ATTEMPTS = 5
const LOCK_MINUTES = 15

const STATUS_ERRORS = {
  pending: ['ACCOUNT_PENDING', 'Your account is waiting for approval by an administrator.'],
  invited: ['ACCOUNT_PENDING', 'Your account is waiting for approval by an administrator.'],
  suspended: ['ACCOUNT_SUSPENDED', 'Your account is suspended. Please contact your administrator.'],
  deactivated: ['ACCOUNT_DEACTIVATED', 'This account has been deactivated.'],
}

const WRONG_DETAILS = 'The sign-in details or password are incorrect'

/** Finds a user by e-mail, username or mobile number (identifier is already lower-case). */
function findByIdentifier(identifier) {
  const phone = identifier.replace(/[\s-]/g, '')
  return prisma.user.findFirst({
    where: { deletedAt: null, OR: [{ email: identifier }, { username: identifier }, { phone }] },
  })
}

const tokensFor = (user, portal) => ({ accessToken: signAccessToken(user, portal), refreshToken: signRefreshToken(user, portal) })

/** The account must belong to the login page used. Checked only after the password, so it reveals nothing to strangers. */
async function assertPortal(user, portal, ipAddress) {
  if (!portal) return
  const portals = await portalsOf(user.id)
  if (portals.includes(portal)) return
  await logActivity({ actorId: user.id, moduleKey: 'users', action: 'login_wrong_portal', entityType: 'user', entityId: user.id, summary: `Tried to sign in on the ${portalLabel(portal)} login`, metadata: { portal, portals }, ipAddress })
  if (!portals.length) throw new HttpError(403, 'NO_PORTAL', 'You have not been added to a project yet. Please ask your administrator.')
  throw new HttpError(403, 'WRONG_PORTAL', `This account does not use the ${portalLabel(portal)} login. Please use the ${portals.map(portalLabel).join(' or ')} login.`, { portals })
}

export async function login({ identifier, password, portal }, ipAddress) {
  const user = await findByIdentifier(identifier)

  if (user?.lockedUntil && user.lockedUntil > new Date()) {
    const minutes = Math.ceil((user.lockedUntil - Date.now()) / 60000)
    throw new HttpError(429, 'ACCOUNT_LOCKED', `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`)
  }

  const valid = user && (await checkPassword(password, user.passwordHash))
  if (!valid) {
    if (user) {
      const failed = user.failedLoginCount + 1
      const lock = failed >= MAX_FAILED_ATTEMPTS
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: lock ? 0 : failed, lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60000) : null },
      })
      await logActivity({ actorId: user.id, moduleKey: 'users', action: lock ? 'login_locked' : 'login_failed', entityType: 'user', entityId: user.id, summary: lock ? `Sign-in locked for ${LOCK_MINUTES} minutes after failed attempts` : 'Failed sign-in attempt', ipAddress })
    }
    throw unauthorized(WRONG_DETAILS)
  }

  if (user.status !== 'active') {
    const [code, message] = STATUS_ERRORS[user.status]
    throw new HttpError(403, code, message)
  }
  await assertPortal(user, portal, ipAddress)

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date(), failedLoginCount: 0, lockedUntil: null },
  })
  await logActivity({ actorId: user.id, moduleKey: 'users', action: 'login_succeeded', entityType: 'user', entityId: user.id, summary: 'Signed in', ...(portal ? { metadata: { portal } } : {}), ipAddress })
  return tokensFor(updated, portal)
}

export async function refresh(token) {
  if (!token) throw unauthorized()
  let payload
  try {
    payload = verifyRefreshToken(token)
  } catch {
    throw unauthorized('Your session has expired. Please sign in again.')
  }
  const user = await prisma.user.findFirst({ where: { id: payload.sub, deletedAt: null, status: 'active' } })
  if (!user || user.tokenVersion !== payload.ver) throw unauthorized()
  return tokensFor(user, payload.portal)
}

/** Signs the user out on every device by invalidating all issued tokens. */
export async function logoutEverywhere(req) {
  await prisma.user.update({ where: { id: req.user.id }, data: { tokenVersion: { increment: 1 } } })
  await logActivity({ actorId: req.user.id, moduleKey: 'users', action: 'logout', entityType: 'user', entityId: req.user.id, summary: 'Signed out', ipAddress: req.ip })
}

/** Changes the signed-in user's password, signs out other sessions and returns fresh tokens. */
export async function changePassword(req, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } })
  if (!(await checkPassword(currentPassword, user.passwordHash))) throw badRequest('Your current password is incorrect')

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(newPassword),
      mustChangePassword: false,
      passwordChangedAt: new Date(),
      tokenVersion: { increment: 1 },
    },
  })
  await logActivity({ actorId: user.id, moduleKey: 'users', action: 'password_changed', entityType: 'user', entityId: user.id, summary: 'Changed own password', ipAddress: req.ip })
  return tokensFor(updated, req.portal)
}

/**
 * Shape used by the Admin app (GET /me): who the user is, which permission keys they hold
 * globally, the differences on specific projects, and which modules are switched on.
 */
export async function getSession(req) {
  const userId = req.user.id
  const [user, global, memberships, modules, principal, portals, attendance] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        username: true,
        avatarUrl: true,
        designation: true,
        mustChangePassword: true,
        roles: { select: { role: { select: { id: true, key: true, name: true } } } },
      },
    }),
    getGlobalPermissions(req),
    prisma.projectMember.findMany({ where: { userId, project: { deletedAt: null } }, select: { projectId: true } }),
    prisma.appModule.findMany({ where: { isEnabled: true }, select: { key: true }, orderBy: { sortOrder: 'asc' } }),
    isPrincipalAdmin(req),
    portalsOf(userId),
    attendanceAccess(userId),
  ])

  // Differences from the global list, per project: extra grants and removed (denied) permissions.
  const projectPermissions = {}
  const projectDenied = {}
  for (const { projectId } of memberships) {
    const { permissions } = await getProjectAccess(req, projectId)
    const extra = [...permissions].filter((key) => !global.has(key))
    const denied = [...global].filter((key) => !permissions.has(key))
    if (extra.length) projectPermissions[projectId] = extra
    if (denied.length) projectDenied[projectId] = denied
  }

  const roles = user.roles.map((r) => r.role)
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
      avatarUrl: user.avatarUrl,
      designation: user.designation,
      roles,
      roleLabel: roles.map((r) => r.name).join(', ') || null,
      isPrincipalAdmin: principal,
      mustChangePassword: user.mustChangePassword,
    },
    // The portal signed in to, or the first one if the account no longer belongs to it. Null: no role and no project yet.
    portal: portals.includes(req.portal) ? req.portal : (portals[0] ?? null),
    portals,
    attendance: { eligible: attendance.eligible },
    permissions: [...global].sort(),
    projectPermissions,
    projectDenied,
    enabledModules: modules.map((m) => m.key),
  }
}
