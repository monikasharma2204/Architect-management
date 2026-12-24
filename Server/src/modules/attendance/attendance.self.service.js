import { prisma } from '../../config/db.js'
import { audit } from '../../lib/activity.js'
import { HttpError, badRequest } from '../../lib/httpError.js'
import { dateKey, dateValue, localParts, zonedInstant } from '../../lib/timezone.js'
import { attendanceAccess } from './attendance.eligibility.js'
import { policiesFor } from './attendance.policies.js'
import { dayStatus, isLate, workedMinutes } from './attendance.rules.js'

/** A person's own attendance. Every function works only on the signed-in user (req.user.id). */

const fail = (status, code, message) => new HttpError(status, code, message)
const isDuplicate = (error) => error.code === 'P2002'

export const recordSelect = {
  id: true,
  userId: true,
  projectId: true,
  workDate: true,
  timezone: true,
  checkInAt: true,
  checkOutAt: true,
  isLate: true,
  correctedAt: true,
  project: { select: { id: true, code: true, name: true } },
}

export const correctionSelect = {
  id: true,
  projectId: true,
  workDate: true,
  requestedCheckInAt: true,
  requestedCheckOutAt: true,
  previousCheckInAt: true,
  previousCheckOutAt: true,
  reason: true,
  status: true,
  decidedAt: true,
  decisionNote: true,
  createdAt: true,
  decidedBy: { select: { name: true } },
  project: { select: { id: true, code: true, name: true } },
}

const toRecord = (record) =>
  record && {
    id: record.id,
    project: record.project,
    timezone: record.timezone,
    checkInAt: record.checkInAt,
    checkOutAt: record.checkOutAt,
    workedMinutes: workedMinutes(record),
    isLate: record.isLate,
    isCorrected: Boolean(record.correctedAt),
  }

export const toCorrection = ({ workDate, ...c }) => ({ ...c, date: dateKey(workDate) })

/** The person's record for today, in the timezone of the project it was marked on. */
async function todaysRecord(userId, now) {
  const last = await prisma.attendanceRecord.findFirst({ where: { userId }, orderBy: { workDate: 'desc' }, select: recordSelect })
  return last && dateKey(last.workDate) === localParts(now, last.timezone).date ? last : null
}

export async function getToday(req) {
  const now = new Date()
  const [{ eligible, projects }, record] = await Promise.all([attendanceAccess(req.user.id), todaysRecord(req.user.id, now)])
  const policies = await policiesFor(projects.map((p) => p.id))
  const list = projects.length ? projects.map((p) => policies.of(p.id)) : [policies.fallback]
  const timezone = record?.timezone ?? list[0].timezone
  const date = localParts(now, timezone).date
  return {
    eligible: eligible || Boolean(record),
    now,
    date,
    timezone,
    status: dayStatus({ record, date, policies: list, now }),
    projects: projects.map((p) => ({ ...p, startTime: policies.of(p.id).startTime, endTime: policies.of(p.id).endTime })),
    record: toRecord(record),
  }
}

/** The project to mark: never picked for the person when they have more than one. */
function chooseProject(projects, projectId) {
  if (!projects.length) throw fail(403, 'ATTENDANCE_NO_PROJECT', 'You are not assigned to a project for attendance. Please ask your administrator.')
  if (!projectId) {
    if (projects.length > 1) throw fail(400, 'ATTENDANCE_CHOOSE_PROJECT', 'Please choose the project you are working on today.')
    return projects[0]
  }
  const project = projects.find((p) => p.id === projectId)
  if (!project) throw fail(403, 'ATTENDANCE_NOT_ASSIGNED', 'You are not assigned to this project.')
  return project
}

async function assertEligible(userId) {
  const access = await attendanceAccess(userId)
  if (!access.eligible) throw fail(403, 'ATTENDANCE_NOT_ENABLED', 'Attendance is not switched on for your account.')
  return access
}

export async function checkIn(req, { projectId }) {
  const { projects } = await assertEligible(req.user.id)
  const now = new Date()
  const already = fail(409, 'ATTENDANCE_ALREADY_IN', 'You have already checked in today.')
  if (await todaysRecord(req.user.id, now)) throw already
  const project = chooseProject(projects, projectId)
  const policy = (await policiesFor([project.id])).of(project.id)
  const workDate = dateValue(localParts(now, policy.timezone).date)
  try {
    await prisma.$transaction(async (tx) => {
      // The unique (userId, workDate) index is what stops two requests at the same moment.
      const row = await tx.attendanceRecord.create({
        data: { userId: req.user.id, projectId: project.id, workDate, timezone: policy.timezone, checkInAt: now, isLate: isLate(now, policy) },
      })
      await audit(req, { projectId: project.id, moduleKey: 'manpower', action: 'attendance_checked_in', entityType: 'attendance_record', entityId: row.id, summary: `${req.user.name} checked in` }, tx)
    })
  } catch (error) {
    throw isDuplicate(error) ? already : error
  }
  return getToday(req)
}

export async function checkOut(req) {
  const now = new Date()
  const record = await todaysRecord(req.user.id, now)
  if (!record) throw fail(409, 'ATTENDANCE_NOT_IN', 'You have not checked in today.')
  const already = fail(409, 'ATTENDANCE_ALREADY_OUT', 'You have already checked out today.')
  if (record.checkOutAt) throw already
  await prisma.$transaction(async (tx) => {
    const { count } = await tx.attendanceRecord.updateMany({ where: { id: record.id, checkOutAt: null }, data: { checkOutAt: now } })
    if (!count) throw already
    await audit(req, { projectId: record.projectId, moduleKey: 'manpower', action: 'attendance_checked_out', entityType: 'attendance_record', entityId: record.id, summary: `${req.user.name} checked out` }, tx)
  })
  return getToday(req)
}

/** One month, newest day first. Days before the person's first check-in are left out, not counted as absent. */
export async function getHistory(req, { month }) {
  const userId = req.user.id
  const now = new Date()
  const { projects } = await attendanceAccess(userId)
  const policies = await policiesFor(projects.map((p) => p.id))
  const list = projects.length ? projects.map((p) => policies.of(p.id)) : [policies.fallback]
  const today = localParts(now, list[0].timezone).date
  const chosen = month ?? today.slice(0, 7)
  const [year, m] = chosen.split('-').map(Number)
  const range = { gte: new Date(Date.UTC(year, m - 1, 1)), lt: new Date(Date.UTC(year, m, 1)) }

  const [records, corrections, first] = await Promise.all([
    prisma.attendanceRecord.findMany({ where: { userId, workDate: range }, select: recordSelect }),
    prisma.attendanceCorrection.findMany({ where: { userId, workDate: range }, select: correctionSelect, orderBy: { createdAt: 'desc' } }),
    prisma.attendanceRecord.findFirst({ where: { userId }, orderBy: { workDate: 'asc' }, select: { workDate: true } }),
  ])
  const byDate = new Map(records.map((r) => [dateKey(r.workDate), r]))
  const firstDate = first && dateKey(first.workDate)

  const days = []
  for (let day = new Date(range.gte); day < range.lt; day = new Date(day.getTime() + 86400000)) {
    const date = dateKey(day)
    const record = byDate.get(date)
    if (!record && (date > today || !projects.length || (date !== today && (!firstDate || date < firstDate)))) continue
    days.push({
      date,
      status: dayStatus({ record, date, policies: list, now }),
      record: toRecord(record) ?? null,
      correctionPending: corrections.some((c) => c.status === 'pending' && dateKey(c.workDate) === date),
    })
  }
  const count = (status) => days.filter((d) => d.status === status).length
  return {
    month: chosen,
    today,
    days: days.reverse(),
    corrections: corrections.map(toCorrection),
    summary: {
      present: records.length,
      absent: count('absent'),
      weeklyOff: count('weekly_off'),
      missingCheckOut: count('missing_check_out'),
      workedMinutes: records.reduce((sum, r) => sum + (workedMinutes(r) ?? 0), 0),
    },
  }
}

export async function requestCorrection(req, { workDate, projectId, checkIn: inTime, checkOut: outTime, reason }) {
  const userId = req.user.id
  const { projects } = await assertEligible(userId)
  const record = await prisma.attendanceRecord.findUnique({ where: { userId_workDate: { userId, workDate: dateValue(workDate) } }, select: recordSelect })
  const project = record ? record.project : chooseProject(projects, projectId)
  const timezone = record?.timezone ?? (await policiesFor([project.id])).of(project.id).timezone

  const now = new Date()
  const today = localParts(now, timezone).date
  const requestedCheckInAt = zonedInstant(workDate, inTime, timezone)
  const requestedCheckOutAt = outTime ? zonedInstant(workDate, outTime, timezone) : null
  if (workDate > today) throw badRequest('Choose today or an earlier date')
  if (requestedCheckInAt > now || (requestedCheckOutAt && requestedCheckOutAt > now)) throw badRequest('The time cannot be in the future')
  if (requestedCheckOutAt && requestedCheckOutAt <= requestedCheckInAt) throw badRequest('Check-out must be after check-in')
  if (!requestedCheckOutAt && workDate < today) throw badRequest('Please enter the check-out time as well')
  const same = (time, instant) => (time ?? null) === (instant ? localParts(instant, timezone).time : null)
  if (record && same(inTime, record.checkInAt) && same(outTime, record.checkOutAt)) throw badRequest('These are the times already recorded')

  try {
    const row = await prisma.$transaction(async (tx) => {
      const created = await tx.attendanceCorrection.create({
        data: { userId, projectId: project.id, workDate: dateValue(workDate), requestedCheckInAt, requestedCheckOutAt, reason },
        select: correctionSelect,
      })
      await audit(req, { projectId: project.id, moduleKey: 'manpower', action: 'attendance_correction_requested', entityType: 'attendance_correction', entityId: created.id, summary: `${req.user.name} asked to correct attendance for ${workDate}`, metadata: { reason, checkIn: inTime, checkOut: outTime ?? null } }, tx)
      return created
    })
    return toCorrection(row)
  } catch (error) {
    throw isDuplicate(error) ? fail(409, 'ATTENDANCE_CORRECTION_PENDING', 'A request for this day is already waiting for approval.') : error
  }
}
