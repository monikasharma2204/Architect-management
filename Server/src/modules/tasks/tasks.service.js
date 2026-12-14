import { prisma } from '../../config/db.js'
import { audit } from '../../lib/activity.js'
import { notFound } from '../../lib/httpError.js'
import { pageMeta, toPrismaPage } from '../../lib/pagination.js'
import { requirePermission } from '../../lib/permissions.js'
import { startOfToday } from '../../lib/dates.js'

const taskSelect = {
  id: true,
  projectId: true,
  parentTaskId: true,
  title: true,
  description: true,
  status: true,
  priority: true,
  startDate: true,
  dueDate: true,
  completedAt: true,
  createdAt: true,
  assignee: { select: { id: true, name: true } },
}

export async function listTasks(projectId, { status, assigneeId, overdue, ...page }) {
  const where = {
    projectId,
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(assigneeId ? { assigneeId } : {}),
    ...(overdue ? { dueDate: { lt: startOfToday() }, status: { notIn: ['done', 'cancelled'] } } : {}),
  }
  const [rows, total] = await Promise.all([
    prisma.task.findMany({ where, select: taskSelect, orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }], ...toPrismaPage(page) }),
    prisma.task.count({ where }),
  ])
  return { data: rows, meta: pageMeta(page, total) }
}

export async function createTask(req, projectId, data) {
  const task = await prisma.task.create({ data: { ...data, projectId, createdById: req.user.id }, select: taskSelect })
  await audit(req, { projectId, moduleKey: 'tasks', action: 'task_created', entityType: 'task', entityId: task.id, summary: `Task created: ${task.title}` })
  return task
}

export async function updateTask(req, id, data) {
  const task = await prisma.task.findFirst({ where: { id, deletedAt: null } })
  if (!task) throw notFound('Task not found')
  await requirePermission(req, 'tasks.edit', task.projectId)

  const completing = data.status === 'done' && task.status !== 'done'
  const updated = await prisma.task.update({
    where: { id },
    data: { ...data, ...(completing ? { completedAt: new Date() } : {}) },
    select: taskSelect,
  })
  if (completing) {
    await audit(req, { projectId: task.projectId, moduleKey: 'tasks', action: 'task_completed', entityType: 'task', entityId: id, summary: `Task completed: ${task.title}` })
  }
  return updated
}
