import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { addMember, api, makeProject, makeUser, prisma } from './helpers.js'

let pa, admin, architect, project, other

beforeAll(async () => {
  pa = await makeUser({ globalRole: 'principal_admin' })
  admin = await makeUser({ globalRole: 'admin' })
  architect = await makeUser()
  project = await makeProject({ progressPct: 20 })
  other = await makeProject({ progressPct: 60 })
  await addMember(project, architect.user, 'architect')
  const plumbing = await prisma.discipline.findUnique({ where: { key: 'plumbing' } })
  const doc = await prisma.document.create({ data: { projectId: project.id, kind: 'drawing', category: 'drawing', title: 'Layout', disciplineId: plumbing.id } })
  const rev = await prisma.documentRevision.create({ data: { documentId: doc.id, revisionNo: 1, revisionLabel: 'V1', status: 'under_review' } })
  await prisma.approval.create({ data: { projectId: project.id, entityType: 'document_revision', entityId: rev.id, title: 'Drawing – Layout (V1)' } })
})

afterAll(() => prisma.$disconnect())

describe('dashboard widgets', () => {
  it('overall progress is the average of the active projects in scope, with no invented task split', async () => {
    const res = await api(pa.token).get(`/dashboard/progress?projectId=${project.id}`)
    expect(res.body.data.overall).toBe(20)
    expect(res.body.data.segments.map((s) => s.value)).toEqual([20, 80])
    expect(res.body.data.tasks).toBeNull()
    const both = await api(architect.token).get('/dashboard/progress')
    expect(both.body.data.overall).toBe(20) // the architect is only on one project
  })

  it('project status carries cover info and type', async () => {
    const res = await api(pa.token).get(`/dashboard/project-status?projectId=${other.id}`)
    expect(res.body.data[0]).toMatchObject({ id: other.id, hasCover: false, progress: 60 })
  })

  it('pending drawing approvals: Principal Admin may decide, Admin may not', async () => {
    const forPa = await api(pa.token).get(`/dashboard/pending-approvals?projectId=${project.id}`)
    const item = forPa.body.data.items.find((i) => i.type === 'drawing')
    expect(item.canDecide).toBe(true)
    expect(item.documentId).toBeTruthy()
    const forAdmin = await api(admin.token).get(`/dashboard/pending-approvals?projectId=${project.id}`)
    expect(forAdmin.body.data.items.find((i) => i.type === 'drawing').canDecide).toBe(false)
  })

  it('pending actions count drawing reviews only for approvers', async () => {
    const forPa = await api(pa.token).get(`/dashboard/pending-actions?projectId=${project.id}`)
    expect(forPa.body.data.find((a) => a.key === 'review_drawings')?.count).toBe(1)
    const forAdmin = await api(admin.token).get(`/dashboard/pending-actions?projectId=${project.id}`)
    expect(forAdmin.body.data.find((a) => a.key === 'review_drawings')).toBeUndefined()
  })
})
