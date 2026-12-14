import { prisma } from '../config/db.js'

/**
 * Writes one activity_logs row (the audit trail). Pass `tx` to write inside a transaction.
 * Prefer `audit(req, …)`, which fills in the actor and IP address from the request.
 */
export async function logActivity(
  { actorId, projectId, moduleKey, action, entityType, entityId, summary, metadata, ipAddress },
  tx = prisma,
) {
  const module = moduleKey ? await tx.appModule.findUnique({ where: { key: moduleKey }, select: { id: true } }) : null
  return tx.activityLog.create({
    data: { actorId, projectId, moduleId: module?.id, action, entityType, entityId, summary, metadata, ipAddress },
  })
}

/** Audit entry for the signed-in user's action. */
export const audit = (req, entry, tx) => logActivity({ actorId: req.user?.id, ipAddress: req.ip, ...entry }, tx)

/** Field-level differences between two records, for audit metadata. Only `fields` are compared. */
export function diff(before, after, fields) {
  const changes = {}
  for (const field of fields) {
    const a = before?.[field] instanceof Date ? before[field].toISOString() : (before?.[field] ?? null)
    const b = after?.[field] instanceof Date ? after[field].toISOString() : (after?.[field] ?? null)
    if (a !== b) changes[field] = { from: a, to: b }
  }
  return changes
}
