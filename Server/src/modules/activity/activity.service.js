import { prisma } from '../../config/db.js'
import { permittedProjectScope } from '../../lib/permissions.js'

/** Latest activity in the projects the user can see, shaped for the Admin feeds. */
export async function listActivity(req, { projectId, since, actions, limit }) {
  const rows = await prisma.activityLog.findMany({
    where: {
      ...(await permittedProjectScope(req, 'activity.view', projectId)),
      ...(since ? { createdAt: { gte: since } } : {}),
      ...(actions?.length ? { action: { in: actions } } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    select: {
      id: true,
      projectId: true,
      action: true,
      summary: true,
      entityType: true,
      entityId: true,
      createdAt: true,
      project: { select: { name: true } },
      actor: { select: { id: true, name: true } },
    },
  })
  return rows.map((row) => ({
    id: row.id,
    projectId: row.projectId,
    type: row.action,
    title: row.summary,
    detail: row.project?.name ?? null,
    site: row.project?.name ?? null,
    actor: row.actor,
    entityType: row.entityType,
    entityId: row.entityId,
    at: row.createdAt,
  }))
}
