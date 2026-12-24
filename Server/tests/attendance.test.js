import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { localParts, zonedInstant } from '../src/lib/timezone.js'
import { signAccessToken } from '../src/lib/tokens.js'
import { addMember, api, makeProject, makeUser, prisma } from './helpers.js'

// 28 Dec 2026 is a Monday. Times are Indian time.
const MON = '2026-12-28'
const at = (time, date = MON) => vi.setSystemTime(zonedInstant(date, time, 'Asia/Kolkata'))
const as = (user) => api(signAccessToken(user)) // signed at the pretended time

let pa, admin, project, second
const worker = async (projects = [project], role = 'site_team') => {
  const { user } = await makeUser()
  for (const p of projects) await addMember(p, user, role)
  return user
}

beforeAll(async () => {
  pa = (await makeUser({ globalRole: 'principal_admin' })).user
  admin = (await makeUser({ globalRole: 'admin' })).user
})
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  at('09:20')
  project = await makeProject()
  second = await makeProject()
})
afterEach(() => vi.useRealTimers())
afterAll(() => prisma.$disconnect())

describe('timezone helpers', () => {
  it('converts both ways, also where the clock changes', () => {
    expect(zonedInstant('2026-12-28', '09:30', 'Asia/Kolkata').toISOString()).toBe('2026-12-28T04:00:00.000Z')
    expect(zonedInstant('2026-07-01', '09:30', 'Europe/London').toISOString()).toBe('2026-07-01T08:30:00.000Z')
    expect(localParts(new Date('2026-12-27T19:00:00Z'), 'Asia/Kolkata')).toMatchObject({ date: '2026-12-28', time: '00:30' })
  })
})

describe('check in and check out', () => {
  it('one project: checks in without choosing, uses the server time, and stays after signing in again', async () => {
    const user = await worker()
    const before = (await as(user).get('/attendance/me')).body.data
    expect(before).toMatchObject({ eligible: true, status: 'not_marked', date: MON, record: null })
    expect(before.projects).toHaveLength(1)

    const res = await as(user).post('/attendance/me/check-in', { checkInAt: '2020-01-01T00:00:00Z' })
    expect(res.status).toBe(200)
    expect(res.body.data).toMatchObject({ status: 'checked_in', record: { checkInAt: '2026-12-28T03:50:00.000Z', isLate: false, project: { id: project.id } } })

    at('18:35')
    expect((await as(user).get('/attendance/me')).body.data.status).toBe('checked_in')
    const out = await as(user).post('/attendance/me/check-out')
    expect(out.body.data).toMatchObject({ status: 'completed', record: { workedMinutes: 555 } })
    expect((await as(user).get('/attendance/me')).body.data.status).toBe('completed')
    const actions = (await prisma.activityLog.findMany({ where: { actorId: user.id }, orderBy: { createdAt: 'asc' } })).map((a) => a.action)
    expect(actions).toEqual(['attendance_checked_in', 'attendance_checked_out'])
  })

  it('several projects: asks which one, never picks', async () => {
    const user = await worker([project, second])
    const res = await as(user).post('/attendance/me/check-in', {})
    expect(res.body.error.code).toBe('ATTENDANCE_CHOOSE_PROJECT')
    expect(await prisma.attendanceRecord.count({ where: { userId: user.id } })).toBe(0)
    const ok = await as(user).post('/attendance/me/check-in', { projectId: second.id })
    expect(ok.body.data.record.project.id).toBe(second.id)
  })

  it('refuses a second check-in, a second check-out and a check-out without check-in', async () => {
    const user = await worker([project, second])
    expect((await as(user).post('/attendance/me/check-out')).body.error.code).toBe('ATTENDANCE_NOT_IN')
    await as(user).post('/attendance/me/check-in', { projectId: project.id })
    const again = await as(user).post('/attendance/me/check-in', { projectId: second.id })
    expect([again.status, again.body.error.code]).toEqual([409, 'ATTENDANCE_ALREADY_IN'])
    at('18:00')
    await as(user).post('/attendance/me/check-out')
    expect((await as(user).post('/attendance/me/check-out')).body.error.code).toBe('ATTENDANCE_ALREADY_OUT')
    expect((await as(user).post('/attendance/me/check-in', { projectId: project.id })).status).toBe(409)
  })

  it('many taps at the same moment make one record', async () => {
    const user = await worker()
    const results = await Promise.all(Array.from({ length: 6 }, () => as(user).post('/attendance/me/check-in', {})))
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409, 409, 409])
    at('18:00')
    const outs = await Promise.all(Array.from({ length: 6 }, () => as(user).post('/attendance/me/check-out')))
    expect(outs.map((r) => r.status).sort()).toEqual([200, 409, 409, 409, 409, 409])
    expect(await prisma.attendanceRecord.count({ where: { userId: user.id } })).toBe(1)
  })

  it('refuses projects the person is not on, and archived or finished ones', async () => {
    const user = await worker([project, second])
    const foreign = await makeProject()
    expect((await as(user).post('/attendance/me/check-in', { projectId: foreign.id })).body.error.code).toBe('ATTENDANCE_NOT_ASSIGNED')
    await prisma.project.update({ where: { id: second.id }, data: { archivedAt: new Date() } })
    expect((await as(user).post('/attendance/me/check-in', { projectId: second.id })).status).toBe(403)
    await prisma.project.update({ where: { id: project.id }, data: { status: 'completed' } })
    expect((await as(user).get('/attendance/me')).body.data).toMatchObject({ eligible: false, projects: [] })
  })

  it('just after midnight in India belongs to the new day', async () => {
    const user = await worker()
    at('00:10')
    await as(user).post('/attendance/me/check-in', {})
    const row = await prisma.attendanceRecord.findFirst({ where: { userId: user.id } })
    expect(row.workDate.toISOString().slice(0, 10)).toBe(MON)
  })
})

describe('who marks attendance', () => {
  it('follows the project role unless an administrator sets it for the person', async () => {
    const eligible = async (user) => (await as(user).get('/me')).body.data.attendance.eligible
    for (const [role, expected] of [['site_team', true], ['architect', false], ['client', false], ['contractor', false]]) {
      expect([role, await eligible(await worker([project], role))]).toEqual([role, expected])
    }
    const architect = await worker([project], 'architect')
    expect((await as(architect).post('/attendance/me/check-in', {})).body.error.code).toBe('ATTENDANCE_NOT_ENABLED')
    expect((await as(admin).patch(`/users/${architect.id}`, { attendanceEnabled: true })).body.data.attendanceEnabled).toBe(true)
    expect((await as(architect).post('/attendance/me/check-in', {})).status).toBe(200)

    const site = await worker()
    await as(admin).patch(`/users/${site.id}`, { attendanceEnabled: false })
    expect(await eligible(site)).toBe(false)
    await as(admin).patch(`/users/${site.id}`, { attendanceEnabled: null })
    expect(await eligible(site)).toBe(true)
  })

  it('people cannot switch it on for themselves, and global roles cannot hold it', async () => {
    const client = await worker([project], 'client')
    expect((await as(client).patch(`/users/${client.id}`, { attendanceEnabled: true })).status).toBe(403)
    const role = await as(pa).post('/roles', { name: `Office ${Date.now()}`, scope: 'global', permissionKeys: ['manpower.attendance_self'] })
    expect(role.status).toBe(400)
  })
})

describe('daily status', () => {
  const statusAt = async (user, time, date) => {
    at(time, date)
    return (await as(user).get('/attendance/me')).body.data.status
  }
  it('is not absent before the cutoff, absent after it, and off on the weekly holiday', async () => {
    const user = await worker()
    expect(await statusAt(user, '11:59')).toBe('not_marked')
    expect(await statusAt(user, '12:00')).toBe('absent')
    expect(await statusAt(user, '13:00', '2026-12-27')).toBe('weekly_off')
  })

  it('follows the project hours set by the Admin', async () => {
    const user = await worker()
    const hours = { startTime: '08:00', endTime: '17:00', absentCutoff: '10:00', graceMinutes: 0, weeklyHolidays: [1], timezone: 'Asia/Kolkata' }
    expect((await as(admin).put(`/attendance/policies/projects/${project.id}`, hours)).status).toBe(200)
    expect(await statusAt(user, '11:00')).toBe('weekly_off') // Monday is now the holiday
    expect(await statusAt(user, '10:30', '2026-12-29')).toBe('absent')
    at('08:01', '2026-12-29')
    expect((await as(user).post('/attendance/me/check-in', {})).body.data.record.isLate).toBe(true)
    at('09:00')
    await as(admin).delete(`/attendance/policies/projects/${project.id}`)
    expect(await statusAt(await worker(), '11:00')).toBe('not_marked')
  })

  it('refuses impossible hours, and Site Team cannot change them', async () => {
    const bad = { startTime: '18:00', endTime: '09:00', absentCutoff: '19:00', graceMinutes: 0, weeklyHolidays: [], timezone: 'Asia/Kolkata' }
    expect((await as(admin).put('/attendance/policies/default', bad)).status).toBe(400)
    expect((await as(admin).put('/attendance/policies/default', { ...bad, startTime: '08:00', endTime: '20:00', timezone: 'Mars/Base' })).status).toBe(400)
    const good = { ...bad, startTime: '08:00', endTime: '20:00' }
    expect((await as(await worker()).put(`/attendance/policies/projects/${project.id}`, good)).status).toBe(403)
  })

  it('a forgotten check-out shows as missing the next day and does not block it', async () => {
    const user = await worker()
    await as(user).post('/attendance/me/check-in', {})
    at('09:20', '2026-12-29')
    expect((await as(user).get('/attendance/me')).body.data.status).toBe('not_marked')
    expect((await as(user).post('/attendance/me/check-out')).body.error.code).toBe('ATTENDANCE_NOT_IN')
    expect((await as(user).post('/attendance/me/check-in', {})).status).toBe(200)
    const history = (await as(user).get('/attendance/me/history?month=2026-12')).body.data
    expect(history.days.map((d) => [d.date, d.status])).toEqual([['2026-12-29', 'checked_in'], [MON, 'missing_check_out']])
    expect(history.summary).toMatchObject({ present: 2, missingCheckOut: 1, absent: 0 })
  })

  it('history leaves out days before the first check-in and counts later gaps', async () => {
    const user = await worker()
    await as(user).post('/attendance/me/check-in', {})
    at('18:20')
    await as(user).post('/attendance/me/check-out')
    at('13:00', '2026-12-30')
    const history = (await as(user).get('/attendance/me/history')).body.data
    expect(history.days.map((d) => d.status)).toEqual(['absent', 'absent', 'completed'])
    expect(history.summary.workedMinutes).toBe(540)
  })
})

describe('correction requests', () => {
  const ask = (user, body) => as(user).post('/attendance/me/corrections', { workDate: MON, checkIn: '09:30', checkOut: '18:30', reason: 'Forgot to mark', ...body })

  it('approved: the times change, the person is told, and the old times are kept', async () => {
    const user = await worker()
    await as(user).post('/attendance/me/check-in', {})
    at('10:00', '2026-12-29')
    const asked = await ask(user)
    expect(asked.status).toBe(201)
    expect((await ask(user)).body.error.code).toBe('ATTENDANCE_CORRECTION_PENDING')
    const list = (await as(admin).get(`/attendance/corrections?projectId=${project.id}`)).body.data
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({ canDecide: true, date: MON, current: { checkOutAt: null } })

    expect((await as(admin).post(`/attendance/corrections/${asked.body.data.id}/approve`, {})).status).toBe(204)
    expect((await as(admin).post(`/attendance/corrections/${asked.body.data.id}/reject`, { note: 'Too late now' })).status).toBe(409)
    const history = (await as(user).get('/attendance/me/history?month=2026-12')).body.data
    expect(history.days.at(-1)).toMatchObject({ status: 'completed', record: { workedMinutes: 540, isCorrected: true } })
    expect(history.corrections[0]).toMatchObject({ status: 'approved', previousCheckInAt: '2026-12-28T03:50:00.000Z' })
    expect((await as(user).get('/notifications')).body.data[0].title).toContain('approved')
    expect(await prisma.activityLog.count({ where: { action: 'attendance_correction_approved', entityId: asked.body.data.id } })).toBe(1)
  })

  it('rejected: needs a reason and changes nothing', async () => {
    const user = await worker()
    at('10:00', '2026-12-29')
    const { id } = (await ask(user)).body.data
    expect((await as(admin).post(`/attendance/corrections/${id}/reject`, {})).status).toBe(400)
    expect((await as(admin).post(`/attendance/corrections/${id}/reject`, { note: 'Not on site' })).status).toBe(204)
    expect(await prisma.attendanceRecord.count({ where: { userId: user.id } })).toBe(0)
    expect((await ask(user)).status).toBe(201) // may ask again
  })

  it('refuses bad times and missing reasons', async () => {
    const user = await worker()
    at('10:00', '2026-12-29')
    expect((await ask(user, { checkOut: '08:00' })).status).toBe(400)
    expect((await ask(user, { checkOut: null })).status).toBe(400)
    expect((await ask(user, { reason: '' })).status).toBe(400)
    expect((await ask(user, { workDate: '2026-12-30' })).status).toBe(400)
    expect((await ask(user, { workDate: '2026-12-29', checkIn: '11:00', checkOut: null })).status).toBe(400)
  })

  it('nobody decides their own, and other projects stay hidden', async () => {
    await addMember(project, admin, 'site_team')
    await as(pa).patch(`/users/${admin.id}`, { attendanceEnabled: true })
    at('10:00', '2026-12-29')
    const own = (await ask(admin, { projectId: project.id })).body.data
    expect((await as(admin).post(`/attendance/corrections/${own.id}/approve`, {})).status).toBe(403)
    const outsider = await worker([second])
    expect((await as(outsider).post(`/attendance/corrections/${own.id}/approve`, {})).status).toBe(404)
    await prisma.user.update({ where: { id: admin.id }, data: { attendanceEnabled: null } })
  })
})

describe('Admin view', () => {
  it('shows check-ins at once, with counts, filters and no e-mail addresses', async () => {
    const [a, b] = [await worker(), await worker()]
    await worker([project], 'client') // not counted
    await as(a).post('/attendance/me/check-in', {})
    const res = await as(admin).get(`/attendance?projectId=${project.id}`)
    expect(res.body.meta.counts).toMatchObject({ total: 2, present: 1, notMarked: 1, absent: 0 })
    expect(JSON.stringify(res.body)).not.toContain('@test.local')
    const present = await as(admin).get(`/attendance?projectId=${project.id}&status=present`)
    expect(present.body.data.map((r) => r.user.id)).toEqual([a.id])
    at('12:30')
    const later = await as(admin).get(`/attendance?projectId=${project.id}&status=absent`)
    expect(later.body.data.map((r) => r.user.id)).toEqual([b.id])
  })

  it('a project-level viewer sees only that project, and "elsewhere" without details', async () => {
    const user = await worker([project, second])
    await as(user).post('/attendance/me/check-in', { projectId: second.id })
    const viewer = await worker([project], 'site_team')
    const member = await prisma.projectMember.findFirst({ where: { userId: viewer.id } })
    const permission = await prisma.permission.findUnique({ where: { key: 'manpower.attendance_view' } })
    await prisma.projectMemberPermission.create({ data: { projectMemberId: member.id, permissionId: permission.id, effect: 'allow' } })
    const res = await as(viewer).get('/attendance')
    const row = res.body.data.find((r) => r.user.id === user.id)
    expect(row).toMatchObject({ status: 'elsewhere', project: null })
    expect(row.checkInAt).toBeUndefined()
    expect((await as(viewer).get(`/attendance?projectId=${second.id}`)).body.data).toEqual([])
  })
})
