import { prisma } from '../../config/db.js'
import { audit } from '../../lib/activity.js'
import { badRequest, conflict, forbidden, notFound } from '../../lib/httpError.js'
import { pageMeta, toPrismaPage } from '../../lib/pagination.js'
import { permittedProjectScope, requirePermission } from '../../lib/permissions.js'
import { dateKey, dateValue, localParts } from '../../lib/timezone.js'
import { eligibilitySelect, memberEligible, OPEN_PROJECT } from './attendance.eligibility.js'
import { defaultPolicy, policiesFor } from './attendance.policies.js'
import { dayStatus, isLate, workedMinutes } from './attendance.rules.js'
import { correctionSelect, recordSelect, toCorrection } from './attendance.self.service.js'

const userSelect = { id: true, name: true, designation: true, avatarUrl: true }
const PRESENT = ['completed', 'checked_in', 'missing_check_out']

/**
 * Everyone who marks attendance on the projects this person may see, with their status for one day.
 * Attendance marked on a project outside that list shows only as "at another project".
 */
export async function listDay(req, { date, projectId, status, search, ...page }) {
  const scope = await permittedProjectScope(req, 'manpower.attendance_view', projectId)
  const ids = scope.projectId.in
  const now = new Date()
  const day = date ?? localParts(now, (await defaultPolicy()).timezone).date
  const workDate = dateValue(day)

  const [members, marked] = await Promise.all([
    prisma.projectMember.findMany({
      where: { projectId: { in: ids }, project: OPEN_PROJECT, user: { deletedAt: null, status: 'active' } },
      select: { ...eligibilitySelect, project: { select: { id: true, code: true, name: true } }, user: { select: { ...userSelect, attendanceEnabled: true } } },
    }),
    prisma.attendanceRecord.findMany({ where: { workDate, projectId: { in: ids } }, select: { ...recordSelect, user: { select: userSelect } } }),
  ])

  const people = new Map()
  const personOf = (user) => {
    if (!people.has(user.id)) people.set(user.id, { user: { id: user.id, name: user.name, designation: user.designation, avatarUrl: user.avatarUrl }, projects: [] })
    return people.get(user.id)
  }
  for (const m of members) if (memberEligible(m, m.user.attendanceEnabled)) personOf(m.user).projects.push(m.project)
  // Someone who has since left the project still shows on the days they marked.
  for (const { user } of marked) personOf(user)

  const userIds = [...people.keys()]
  const [records, firsts, policies] = await Promise.all([
    prisma.attendanceRecord.findMany({ where: { workDate, userId: { in: userIds } }, select: recordSelect }),
    prisma.attendanceRecord.groupBy({ by: ['userId'], where: { userId: { in: userIds } }, _min: { workDate: true } }),
    policiesFor(ids),
  ])
  const recordOf = new Map(records.map((r) => [r.userId, r]))
  const firstOf = new Map(firsts.map((f) => [f.userId, dateKey(f._min.workDate)]))

  let rows = []
  for (const { user, projects } of people.values()) {
    const record = recordOf.get(user.id)
    if (record && !ids.includes(record.projectId)) {
      rows.push({ user, projects, status: 'elsewhere', project: null })
      continue
    }
    const list = projects.map((p) => policies.of(p.id))
    const today = localParts(now, (list[0] ?? policies.fallback).timezone).date
    // Earlier days count from the person's first check-in, so a new starter is never shown as absent before it.
    if (!record && (day > today || (day < today && !(firstOf.get(user.id) <= day)))) continue
    rows.push({
      user,
      projects,
      project: record?.project ?? null,
      status: dayStatus({ record, date: day, policies: list, now }),
      timezone: record?.timezone,
      checkInAt: record?.checkInAt ?? null,
      checkOutAt: record?.checkOutAt ?? null,
      workedMinutes: workedMinutes(record),
      isLate: record?.isLate ?? false,
      isCorrected: Boolean(record?.correctedAt),
    })
  }

  const count = (...keys) => rows.filter((r) => keys.includes(r.status)).length
  const counts = {
    total: rows.length,
    present: count(...PRESENT),
    checkedIn: count('checked_in'),
    completed: count('completed'),
    missingCheckOut: count('missing_check_out'),
    notMarked: count('not_marked'),
    absent: count('absent'),
    weeklyOff: count('weekly_off'),
    elsewhere: count('elsewhere'),
  }

  if (status) rows = rows.filter((r) => (status === 'present' ? PRESENT.includes(r.status) : r.status === status))
  if (search) {
    const text = search.toLowerCase()
    rows = rows.filter((r) => [r.user.name, r.user.designation].some((v) => v?.toLowerCase().includes(text)))
  }
  rows.sort((a, b) => a.user.name.localeCompare(b.user.name))
  const { skip, take } = toPrismaPage(page)
  return { data: rows.slice(skip, skip + take), meta: { ...pageMeta(page, rows.length), date: day, counts } }
}

export async function listCorrections(req, { projectId, status, ...page }) {
  const where = { status, ...(await permittedProjectScope(req, 'manpower.attendance_manage', projectId)) }
  const [rows, total] = await Promise.all([
    prisma.attendanceCorrection.findMany({
      where,
      select: { ...correctionSelect, userId: true, user: { select: userSelect } },
      orderBy: status === 'pending' ? { createdAt: 'asc' } : { decidedAt: 'desc' },
      ...toPrismaPage(page),
    }),
    prisma.attendanceCorrection.count({ where }),
  ])
  // The times recorded now, so the person deciding sees what would change.
  const current = await prisma.attendanceRecord.findMany({
    where: { OR: rows.map((r) => ({ userId: r.userId, workDate: r.workDate })) },
    select: { userId: true, workDate: true, checkInAt: true, checkOutAt: true },
  })
  const key = (r) => `${r.userId}|${dateKey(r.workDate)}`
  const currentOf = new Map(current.map((r) => [key(r), { checkInAt: r.checkInAt, checkOutAt: r.checkOutAt }]))
  const policies = await policiesFor(rows.map((r) => r.projectId))
  return {
    data: rows.map((r) => ({
      ...toCorrection(r),
      timezone: policies.of(r.projectId).timezone,
      current: currentOf.get(key(r)) ?? null,
      canDecide: r.status === 'pending' && r.userId !== req.user.id,
    })),
    meta: pageMeta(page, total),
  }
}

/** Approve or reject a request. Nobody decides their own. */
export async function decideCorrection(req, id, approve, note) {
  const row = await prisma.attendanceCorrection.findUnique({ where: { id }, include: { user: { select: { name: true } } } })
  // A request on a project the person cannot manage looks the same as one that does not exist.
  if (!row) throw notFound('Request not found')
  await requirePermission(req, 'manpower.attendance_manage', row.projectId).catch(() => {
    throw notFound('Request not found')
  })
  if (row.userId === req.user.id) throw forbidden('You cannot decide your own request')

  const policy = (await policiesFor([row.projectId])).of(row.projectId)
  const day = dateKey(row.workDate)
  await prisma.$transaction(async (tx) => {
    const where = { userId_workDate: { userId: row.userId, workDate: row.workDate } }
    const record = await tx.attendanceRecord.findUnique({ where })
    const { count } = await tx.attendanceCorrection.updateMany({
      where: { id, status: 'pending' },
      data: {
        status: approve ? 'approved' : 'rejected',
        decidedById: req.user.id,
        decidedAt: new Date(),
        decisionNote: note || null,
        previousCheckInAt: record?.checkInAt ?? null,
        previousCheckOutAt: record?.checkOutAt ?? null,
      },
    })
    if (!count) throw conflict('This request has already been decided')

    const checkInAt = row.requestedCheckInAt
    const checkOutAt = row.requestedCheckOutAt ?? record?.checkOutAt ?? null
    if (approve) {
      if (record && record.projectId !== row.projectId) throw conflict('Attendance for this day is now recorded on another project. Reject this request and ask for a new one.')
      if (checkOutAt && checkOutAt <= checkInAt) throw badRequest('The check-out recorded is before the requested check-in. Reject this request and ask for a new one.')
      const times = { checkInAt, checkOutAt, isLate: isLate(checkInAt, policy), correctedAt: new Date() }
      await tx.attendanceRecord.upsert({
        where,
        update: times,
        create: { ...times, userId: row.userId, projectId: row.projectId, workDate: row.workDate, timezone: policy.timezone },
      })
    }
    await tx.notification.create({
      data: {
        userId: row.userId,
        projectId: row.projectId,
        type: 'attendance_correction',
        title: approve ? 'Attendance correction approved' : 'Attendance correction not approved',
        body: note || `For ${day}`,
        entityType: 'attendance_correction',
        entityId: id,
        link: `/my-attendance?month=${day.slice(0, 7)}`,
      },
    })
    await audit(req, {
      projectId: row.projectId,
      moduleKey: 'manpower',
      action: approve ? 'attendance_correction_approved' : 'attendance_correction_rejected',
      entityType: 'attendance_correction',
      entityId: id,
      summary: `Attendance correction ${approve ? 'approved' : 'rejected'} for ${row.user.name}, ${day}`,
      metadata: { reason: row.reason, note: note || null, from: { checkInAt: record?.checkInAt ?? null, checkOutAt: record?.checkOutAt ?? null }, ...(approve ? { to: { checkInAt, checkOutAt } } : {}) },
    }, tx)
  })
}
