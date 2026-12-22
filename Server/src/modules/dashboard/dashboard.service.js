import { prisma } from '../../config/db.js'
import { env } from '../../config/env.js'
import { addDays, startOfToday } from '../../lib/dates.js'
import { accessibleProjectIds, hasPermission, permittedProjectScope } from '../../lib/permissions.js'
import { listActivity } from '../activity/activity.service.js'
import { approvalSelect, DECISION_PERMISSIONS } from '../approvals/approvals.service.js'

/**
 * Data for the Admin dashboard. Each function matches one widget and one endpoint.
 * Every query is limited to projects the user can access (and to one project when projectId is given),
 * and to projects where the user holds the permission behind that data (project overrides included).
 *
 * "Starting Soon" and "Near Completion" use DASHBOARD_STARTING_SOON_DAYS and
 * DASHBOARD_NEAR_COMPLETION_PCT from .env, defaults until the business rules are confirmed.
 */

const OPEN_TASK = { notIn: ['done', 'cancelled'] }
const OPEN_ISSUE = { in: ['open', 'in_progress'] }
const FEED_ACTIONS = ['drawing_uploaded', 'dsr_submitted', 'manpower_updated', 'issue_raised']

async function projectWhere(req, projectId) {
  const ids = await accessibleProjectIds(req)
  const where = { deletedAt: null, archivedAt: null }
  if (projectId) return { ...where, id: ids && !ids.includes(projectId) ? '00000000-0000-0000-0000-000000000000' : projectId }
  return ids ? { ...where, id: { in: ids } } : where
}

export async function getStats(req, projectId) {
  const where = await projectWhere(req, projectId)
  const today = startOfToday()
  const [total, active, startingSoon, nearCompletion, completed] = await Promise.all([
    prisma.project.count({ where: { ...where, status: { not: 'cancelled' } } }),
    prisma.project.count({ where: { ...where, status: 'active' } }),
    prisma.project.count({
      where: { ...where, status: 'planned', startDate: { gte: today, lte: addDays(today, env.DASHBOARD_STARTING_SOON_DAYS) } },
    }),
    prisma.project.count({ where: { ...where, status: 'active', progressPct: { gte: env.DASHBOARD_NEAR_COMPLETION_PCT } } }),
    prisma.project.count({ where: { ...where, status: 'completed' } }),
  ])
  return { total, active, startingSoon, nearCompletion, completed }
}

/**
 * Overall progress = the average progress (projects.progressPct, set on each project) of the active
 * projects in scope. The work-item breakdown comes from real tasks and is left out when there are none.
 */
export async function getProgress(req, projectId) {
  const projects = { ...(await projectWhere(req, projectId)), status: 'active' }
  const [agg, groups] = await Promise.all([
    prisma.project.aggregate({ where: projects, _avg: { progressPct: true }, _count: { _all: true } }),
    prisma.task.groupBy({
      by: ['status'],
      where: { deletedAt: null, status: { not: 'cancelled' }, project: projects },
      _count: { _all: true },
    }),
  ])
  if (!agg._count._all) return null

  const overall = Math.round(agg._avg.progressPct ?? 0)
  const count = (statuses) => groups.filter((g) => statuses.includes(g.status)).reduce((sum, g) => sum + g._count._all, 0)
  const total = count(['todo', 'in_progress', 'in_review', 'done'])
  return {
    overall,
    projectCount: agg._count._all,
    segments: [
      { key: 'completed', label: 'Completed', value: overall },
      { key: 'remaining', label: 'Remaining', value: 100 - overall },
    ],
    tasks: total ? { total, done: count(['done']), inProgress: count(['in_progress', 'in_review']), notStarted: count(['todo']) } : null,
  }
}

export async function getProjectStatus(req, projectId) {
  const rows = await prisma.project.findMany({
    where: { ...(await projectWhere(req, projectId)), status: 'active' },
    orderBy: { name: 'asc' },
    take: 6,
    select: { id: true, code: true, name: true, type: true, city: true, status: true, health: true, progressPct: true, coverUpdatedAt: true },
  })
  return rows.map(({ progressPct, coverUpdatedAt, ...p }) => ({
    ...p,
    // Health is set by people on the project (Projects → Edit). Never guessed from progress.
    health: p.health ?? null,
    progress: progressPct,
    hasCover: Boolean(coverUpdatedAt),
    coverVersion: coverUpdatedAt ? coverUpdatedAt.getTime() : null,
  }))
}

const APPROVAL_DISPLAY_TYPE = { document_revision: 'drawing' }

/**
 * Pending approvals in scope. Each item says whether the signed-in user may decide it on its project
 * (drawings: drawings.approve; purchase orders: procurement.approve…), so Review buttons follow permissions.
 */
export async function getPendingApprovals(req, projectId) {
  const where = { status: 'pending', ...(await permittedProjectScope(req, 'approvals.view', projectId)) }
  const [items, total] = await Promise.all([
    prisma.approval.findMany({ where, select: approvalSelect, orderBy: { createdAt: 'desc' }, take: 4 }),
    prisma.approval.count({ where }),
  ])
  const revisionIds = items.filter((a) => a.entityType === 'document_revision').map((a) => a.entityId)
  const revisions = revisionIds.length
    ? await prisma.documentRevision.findMany({ where: { id: { in: revisionIds } }, select: { id: true, documentId: true } })
    : []

  const result = []
  for (const a of items) {
    const permission = DECISION_PERMISSIONS[a.entityType] ?? 'approvals.decide'
    const documentId = revisions.find((r) => r.id === a.entityId)?.documentId
    result.push({
      id: a.id,
      projectId: a.projectId,
      type: APPROVAL_DISPLAY_TYPE[a.entityType] ?? a.entityType,
      title: a.title,
      site: a.project?.name ?? null,
      requestedBy: a.requestedBy?.name ?? null,
      createdAt: a.createdAt,
      dueDate: a.dueDate,
      documentId: documentId ?? null,
      canDecide: a.projectId ? await hasPermission(req, permission, a.projectId) : await hasPermission(req, permission),
      action: a.entityType === 'material_request' ? 'approve' : 'review',
    })
  }
  return { total, items: result }
}

/** Counts of work waiting, only for actions the user is allowed to perform. */
export async function getPendingActions(req, projectId) {
  const definitions = [
    {
      key: 'review_drawings',
      permission: 'drawings.approve',
      count: (scope) => prisma.documentRevision.count({ where: { status: 'under_review', document: { status: 'active', deletedAt: null, ...scope } } }),
    },
    { key: 'approve_tasks', permission: 'tasks.approve', count: (scope) => prisma.task.count({ where: { ...scope, deletedAt: null, status: 'in_review' } }) },
    { key: 'close_issues', permission: 'issues.close', count: (scope) => prisma.issue.count({ where: { ...scope, deletedAt: null, status: 'resolved' } }) },
    {
      key: 'process_purchase_orders',
      permission: 'procurement.process',
      count: (scope) => prisma.approval.count({ where: { ...scope, status: 'pending', entityType: 'purchase_order' } }),
    },
  ]

  const results = []
  for (const definition of definitions) {
    const scope = await permittedProjectScope(req, definition.permission, projectId)
    if (scope.projectId.in.length) results.push({ key: definition.key, count: await definition.count(scope) })
  }
  // Account approvals are company-wide, so they do not depend on the selected project.
  if (await hasPermission(req, 'users.approve')) {
    results.push({ key: 'approve_users', count: await prisma.user.count({ where: { status: 'pending', deletedAt: null } }) })
  }
  return results
}

export function getTodaysActivities(req, projectId) {
  return listActivity(req, { projectId, since: startOfToday(), actions: FEED_ACTIONS, limit: 6 })
}

export async function getAlerts(req, projectId) {
  const projects = await projectWhere(req, projectId)
  const today = startOfToday()

  const [atRisk, overdue, pendingApprovals] = await Promise.all([
    prisma.project.findMany({ where: { ...projects, status: 'active', health: { in: ['at_risk', 'delayed'] } }, select: { name: true, progressPct: true } }),
    permittedProjectScope(req, 'tasks.view', projectId).then((scope) =>
      prisma.task.findMany({ where: { ...scope, deletedAt: null, status: OPEN_TASK, dueDate: { lt: today } }, select: { project: { select: { name: true } } } }),
    ),
    permittedProjectScope(req, 'approvals.view', projectId).then((scope) => prisma.approval.count({ where: { ...scope, status: 'pending' } })),
  ])

  const alerts = []
  if (atRisk.length) {
    alerts.push({
      id: 'projects-at-risk',
      severity: 'danger',
      title: `${atRisk.length} ${atRisk.length === 1 ? 'Project' : 'Projects'} At Risk`,
      detail: atRisk.map((p) => `${p.name} (${p.progressPct}%)`).join(', '),
      to: '/projects',
    })
  }
  if (overdue.length) {
    const names = [...new Set(overdue.map((t) => t.project.name))]
    alerts.push({
      id: 'overdue-tasks',
      severity: 'warning',
      title: `${overdue.length} Overdue ${overdue.length === 1 ? 'Task' : 'Tasks'}`,
      detail: `Across ${names.length} ${names.length === 1 ? 'project' : 'projects'} (${names.join(', ')})`,
      to: '/tasks',
    })
  }
  if (pendingApprovals) {
    alerts.push({
      id: 'pending-approvals',
      severity: 'info',
      title: `${pendingApprovals} Pending ${pendingApprovals === 1 ? 'Approval' : 'Approvals'}`,
      detail: 'Drawings, purchase orders and requests',
      to: '/projects',
    })
  }
  return alerts
}

export async function getOverdueTasks(req, projectId) {
  const where = { ...(await permittedProjectScope(req, 'tasks.view', projectId)), deletedAt: null, status: OPEN_TASK, dueDate: { lt: startOfToday() } }
  const [items, total] = await Promise.all([
    prisma.task.findMany({ where, orderBy: { dueDate: 'asc' }, take: 3, select: { id: true, projectId: true, title: true, dueDate: true, project: { select: { name: true } } } }),
    prisma.task.count({ where }),
  ])
  return { total, items: items.map(({ project, ...t }) => ({ ...t, site: project.name })) }
}

const SEVERITY_ORDER = { high: 0, medium: 1, low: 2 }

export async function getOpenIssues(req, projectId) {
  const where = { ...(await permittedProjectScope(req, 'issues.view', projectId)), deletedAt: null, status: OPEN_ISSUE }
  const [rows, total] = await Promise.all([
    prisma.issue.findMany({ where, orderBy: { raisedAt: 'desc' }, take: 20, select: { id: true, projectId: true, title: true, severity: true, raisedAt: true, project: { select: { name: true } } } }),
    prisma.issue.count({ where }),
  ])
  const items = rows
    .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])
    .slice(0, 3)
    .map(({ project, ...i }) => ({ ...i, site: project.name }))
  return { total, items }
}
