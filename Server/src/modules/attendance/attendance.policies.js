import { prisma } from '../../config/db.js'
import { audit, diff } from '../../lib/activity.js'
import { notFound } from '../../lib/httpError.js'
import { permittedProjectScope } from '../../lib/permissions.js'

const FIELDS = ['startTime', 'endTime', 'absentCutoff', 'graceMinutes', 'weeklyHolidays', 'timezone']
const select = { id: true, projectId: true, ...Object.fromEntries(FIELDS.map((f) => [f, true])), updatedAt: true, updatedBy: { select: { name: true } } }

export async function defaultPolicy() {
  const policy = await prisma.attendancePolicy.findFirst({ where: { projectId: null }, select })
  if (!policy) throw new Error('The default attendance policy is missing. Run the database migrations.')
  return policy
}

/** projectId -> policy, with the company default for projects that have none of their own. */
export async function policiesFor(projectIds) {
  const [fallback, own] = await Promise.all([
    defaultPolicy(),
    prisma.attendancePolicy.findMany({ where: { projectId: { in: [...new Set(projectIds)] } }, select }),
  ])
  const map = new Map(own.map((p) => [p.projectId, p]))
  return { fallback, of: (projectId) => map.get(projectId) ?? fallback }
}

/** The company default and every project this person may set hours for. */
export async function listPolicies(req) {
  const scope = await permittedProjectScope(req, 'manpower.settings')
  const [fallback, projects] = await Promise.all([
    defaultPolicy(),
    prisma.project.findMany({ where: { id: scope.projectId }, select: { id: true, code: true, name: true, attendancePolicy: { select } }, orderBy: { name: 'asc' } }),
  ])
  return { default: fallback, projects: projects.map(({ attendancePolicy, ...p }) => ({ ...p, policy: attendancePolicy })) }
}

const forDiff = (policy) => policy && { ...policy, weeklyHolidays: policy.weeklyHolidays.join(',') }

async function record(req, before, after, projectId, name, tx) {
  const changes = diff(forDiff(before), forDiff(after), FIELDS)
  if (!Object.keys(changes).length) return
  await audit(req, { projectId, moduleKey: 'manpower', action: 'attendance_policy_changed', entityType: 'attendance_policy', entityId: after.id, summary: `Attendance hours changed: ${name}`, metadata: { changes } }, tx)
}

export async function saveDefaultPolicy(req, data) {
  return prisma.$transaction(async (tx) => {
    const before = await tx.attendancePolicy.findFirstOrThrow({ where: { projectId: null }, select })
    const after = await tx.attendancePolicy.update({ where: { id: before.id }, data: { ...data, updatedById: req.user.id }, select })
    await record(req, before, after, undefined, 'company default', tx)
    return after
  })
}

export async function saveProjectPolicy(req, projectId, data) {
  const project = await prisma.project.findFirst({ where: { id: projectId, deletedAt: null }, select: { name: true } })
  if (!project) throw notFound('Project not found')
  const fallback = await defaultPolicy()
  return prisma.$transaction(async (tx) => {
    const before = (await tx.attendancePolicy.findUnique({ where: { projectId }, select })) ?? fallback
    const values = { ...data, updatedById: req.user.id }
    const after = await tx.attendancePolicy.upsert({ where: { projectId }, update: values, create: { ...values, projectId }, select })
    await record(req, before, after, projectId, project.name, tx)
    return after
  })
}

/** Back to the company default. */
export async function clearProjectPolicy(req, projectId) {
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.attendancePolicy.deleteMany({ where: { projectId } })
    if (count) await audit(req, { projectId, moduleKey: 'manpower', action: 'attendance_policy_changed', entityType: 'project', entityId: projectId, summary: 'Attendance hours set back to the company default' }, tx)
  })
}
