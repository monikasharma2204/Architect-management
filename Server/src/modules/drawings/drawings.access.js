import { prisma } from '../../config/db.js'
import { getGlobalPermissions, getProjectAccess } from '../../lib/permissions.js'

/**
 * Builds the context the drawings policy needs for one user on one project:
 * their effective permissions there, and which disciplines they may see.
 *
 * - Company-wide holders of drawings.view (Principal Admin, Admin) see every discipline.
 * - Project members follow their membership: "all", or only the disciplines chosen for them.
 * - Anyone else gets no permissions on the project.
 * Cached per request, like the permission resolver.
 */
export async function drawingContext(req, projectId) {
  req.drawingContextCache ??= new Map()
  if (req.drawingContextCache.has(projectId)) return req.drawingContextCache.get(projectId)

  const [global, access, member] = await Promise.all([
    getGlobalPermissions(req),
    getProjectAccess(req, projectId),
    prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: req.user.id } },
      select: { disciplineAccess: true, disciplines: { select: { disciplineId: true } } },
    }),
  ])

  const companyWide = global.has('drawings.view') || global.has('drawings.documents_view')
  const reachable = companyWide || global.has('projects.view_all') || access.isMember
  const context = {
    userId: req.user.id,
    projectId,
    isMember: access.isMember,
    isArchivedProject: access.isArchived,
    permissions: reachable ? access.permissions : new Set(),
    allDisciplines: companyWide || member?.disciplineAccess !== 'selected',
    disciplineIds: new Set(member?.disciplines.map((d) => d.disciplineId) ?? []),
  }
  req.drawingContextCache.set(projectId, context)
  return context
}

/** Prisma filter for documents in disciplines the user may see (documents without a discipline always pass). */
export const disciplineWhere = (ctx) =>
  ctx.allDisciplines ? {} : { OR: [{ disciplineId: null }, { disciplineId: { in: [...ctx.disciplineIds] } }] }
