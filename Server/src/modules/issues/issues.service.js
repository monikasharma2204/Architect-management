import { prisma } from '../../config/db.js'
import { audit } from '../../lib/activity.js'
import { notFound } from '../../lib/httpError.js'
import { pageMeta, toPrismaPage } from '../../lib/pagination.js'
import { requirePermission } from '../../lib/permissions.js'

const issueSelect = {
  id: true,
  projectId: true,
  title: true,
  description: true,
  category: true,
  severity: true,
  status: true,
  raisedAt: true,
  closedAt: true,
  raisedBy: { select: { id: true, name: true } },
  assignedTo: { select: { id: true, name: true } },
}

export async function listIssues(projectId, { status, severity, ...page }) {
  const where = { projectId, deletedAt: null, ...(status ? { status } : {}), ...(severity ? { severity } : {}) }
  const [rows, total] = await Promise.all([
    prisma.issue.findMany({ where, select: issueSelect, orderBy: { raisedAt: 'desc' }, ...toPrismaPage(page) }),
    prisma.issue.count({ where }),
  ])
  return { data: rows, meta: pageMeta(page, total) }
}

export async function createIssue(req, projectId, data) {
  const issue = await prisma.issue.create({ data: { ...data, projectId, raisedById: req.user.id }, select: issueSelect })
  await audit(req, { projectId, moduleKey: 'issues', action: 'issue_raised', entityType: 'issue', entityId: issue.id, summary: `Issue raised${issue.category ? ` (${issue.category})` : ''}: ${issue.title}` })
  return issue
}

export async function updateIssue(req, id, data) {
  const issue = await prisma.issue.findFirst({ where: { id, deletedAt: null } })
  if (!issue) throw notFound('Issue not found')
  // Closing needs its own permission; other edits need issues.edit.
  await requirePermission(req, data.status === 'closed' ? 'issues.close' : 'issues.edit', issue.projectId)

  const closing = data.status === 'closed' && issue.status !== 'closed'
  const updated = await prisma.issue.update({
    where: { id },
    data: { ...data, ...(closing ? { closedAt: new Date() } : {}) },
    select: issueSelect,
  })
  if (closing) {
    await audit(req, { projectId: issue.projectId, moduleKey: 'issues', action: 'issue_closed', entityType: 'issue', entityId: id, summary: `Issue closed: ${issue.title}` })
  }
  return updated
}
