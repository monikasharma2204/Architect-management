import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { addMember, api, makeProject, makeUser, prisma } from './helpers.js'

let pa, admin, architect, consultant, site, outsider, project, consultantMember

beforeAll(async () => {
  pa = await makeUser({ globalRole: 'principal_admin' })
  admin = await makeUser({ globalRole: 'admin' })
  architect = await makeUser()
  consultant = await makeUser()
  site = await makeUser()
  outsider = await makeUser()
  project = await makeProject()
  await addMember(project, architect.user, 'architect')
  consultantMember = await addMember(project, consultant.user, 'consultant', ['structural'])
  await addMember(project, site.user, 'site_team', ['structural'])
})

afterAll(() => prisma.$disconnect())

describe('seeded catalogue', () => {
  it('has the confirmed drawing permissions and no retired ones', async () => {
    const keys = (await prisma.permission.findMany({ where: { key: { startsWith: 'drawings.' } } })).map((p) => p.key)
    expect(keys).toContain('drawings.upload_gfc')
    expect(keys).toContain('drawings.view_history')
    expect(keys).not.toContain('drawings.review')
  })
  it('creates the Consultant role with selected-discipline access', async () => {
    const role = await prisma.role.findUnique({ where: { key: 'consultant' } })
    expect(role.scope).toBe('project')
    expect(role.defaultDisciplineAccess).toBe('selected')
  })
  it('seeds disciplines, designations and the Architect statuses', async () => {
    expect(await prisma.discipline.count()).toBeGreaterThanOrEqual(10)
    expect(await prisma.consultantDesignation.findUnique({ where: { name: 'MEP Consultant' } })).not.toBeNull()
    const keys = (await prisma.drawingIssueStatus.findMany()).map((s) => s.key)
    expect(keys).toEqual(expect.arrayContaining(['gfc', 'for_information', 'preliminary', 'tender', 'for_coordination', 'under_review']))
  })
})

describe('drawing settings API', () => {
  it('returns lists and the 100 MB upload limit', async () => {
    const res = await api(architect.token).get('/drawing-settings')
    expect(res.status).toBe(200)
    expect(res.body.data.uploadMaxBytes).toBe(100 * 1024 * 1024)
    expect(res.body.data.allowedExtensions).toEqual(expect.arrayContaining(['pdf', 'dwg', 'dxf', 'webp']))
  })
  it('is refused to someone with no drawing access anywhere', async () => {
    expect((await api(outsider.token).get('/drawing-settings')).status).toBe(403)
  })
})

describe('my drawing access on a project', () => {
  it('Principal Admin sees all disciplines and holds approve, not upload_gfc', async () => {
    const res = await api(pa.token).get(`/projects/${project.id}/drawings/access`)
    expect(res.status).toBe(200)
    expect(res.body.data.allDisciplines).toBe(true)
    expect(res.body.data.permissions).toContain('drawings.approve')
    expect(res.body.data.permissions).not.toContain('drawings.upload_gfc')
  })
  it('Admin does not hold approve', async () => {
    const res = await api(admin.token).get(`/projects/${project.id}/drawings/access`)
    expect(res.body.data.permissions).not.toContain('drawings.approve')
    expect(res.body.data.permissions).toContain('drawings.view_history')
  })
  it('Architect holds upload_gfc on the project', async () => {
    const res = await api(architect.token).get(`/projects/${project.id}/drawings/access`)
    expect(res.body.data.permissions).toEqual(expect.arrayContaining(['drawings.upload_gfc', 'drawings.approve']))
  })
  it('Consultant is limited to their disciplines', async () => {
    const res = await api(consultant.token).get(`/projects/${project.id}/drawings/access`)
    expect(res.body.data.allDisciplines).toBe(false)
    expect(res.body.data.disciplineIds).toHaveLength(1)
  })
  it('a non-member gets 403 (no IDOR through the project id)', async () => {
    expect((await api(outsider.token).get(`/projects/${project.id}/drawings/access`)).status).toBe(403)
    expect((await api(site.token).get(`/projects/${(await makeProject()).id}/drawings/access`)).status).toBe(403)
  })
})

describe('member discipline access', () => {
  it('Principal Admin sets a consultant to MEP disciplines with a designation', async () => {
    const mep = await prisma.consultantDesignation.findUnique({ where: { name: 'MEP Consultant' } })
    const plumbing = await prisma.discipline.findUnique({ where: { key: 'plumbing' } })
    const res = await api(pa.token).put(`/projects/${project.id}/members/${consultantMember.id}/drawing-access`, {
      disciplineAccess: 'selected',
      disciplineIds: [plumbing.id],
      consultantDesignationId: mep.id,
    })
    expect(res.status).toBe(200)
    expect(res.body.data.disciplines.map((d) => d.key)).toEqual(['plumbing'])
    expect(res.body.data.consultantDesignation.name).toBe('MEP Consultant')
    const log = await prisma.activityLog.findFirst({ where: { action: 'member_drawing_access_changed', entityId: consultantMember.id } })
    expect(log).not.toBeNull()
  })
  it('"selected" with no discipline is refused', async () => {
    const res = await api(pa.token).put(`/projects/${project.id}/members/${consultantMember.id}/drawing-access`, { disciplineAccess: 'selected', disciplineIds: [] })
    expect(res.status).toBe(400)
  })
  it('a consultant cannot change their own access', async () => {
    const res = await api(consultant.token).put(`/projects/${project.id}/members/${consultantMember.id}/drawing-access`, { disciplineAccess: 'all' })
    expect(res.status).toBe(403)
  })
})

describe('roles guard', () => {
  it('a global role cannot receive drawings.upload_gfc', async () => {
    const adminRole = await prisma.role.findUnique({ where: { key: 'admin' } })
    const res = await api(pa.token).put(`/roles/${adminRole.id}/permissions`, { permissionKeys: ['drawings.view', 'drawings.upload_gfc'] })
    expect(res.status).toBe(400)
  })
})
