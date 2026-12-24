import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { connectStorage, discipline, newDrawing, uploadDrawing } from './drawingHelpers.js'
import { addMember, api, makeProject, makeUser, prisma } from './helpers.js'

let pa, admin, architect, architect2, consultant, consultantElec, site, project, structural, electrical

beforeAll(async () => {
  pa = await makeUser({ globalRole: 'principal_admin' })
  admin = await makeUser({ globalRole: 'admin' })
  architect = await makeUser()
  architect2 = await makeUser()
  consultant = await makeUser()
  consultantElec = await makeUser()
  site = await makeUser()
  project = await makeProject()
  await addMember(project, architect.user, 'architect')
  await addMember(project, architect2.user, 'architect')
  await addMember(project, consultant.user, 'consultant', ['structural'])
  await addMember(project, consultantElec.user, 'consultant', ['electrical'])
  await addMember(project, site.user, 'site_team')
  structural = await discipline('structural')
  electrical = await discipline('electrical')
  await connectStorage(pa, project)
})

afterAll(() => prisma.$disconnect())

const gfcOf = async (documentId) => (await prisma.document.findUnique({ where: { id: documentId }, include: { currentGfcRevision: true } })).currentGfcRevision

describe('reject, resubmit, approve (the full consultant loop)', () => {
  let first, second
  it('the Architect sees the consultant’s upload in the review queue', async () => {
    first = await uploadDrawing(consultant, project, newDrawing('S-1', structural))
    const queue = await api(architect.token).get(`/projects/${project.id}/drawings/review`)
    const row = queue.body.data.find((r) => r.id === first.revisionId)
    expect(row).toMatchObject({ canDecide: true, revisionLabel: 'V1' })
  })
  it('the site team and the other consultant cannot see the queue', async () => {
    expect((await api(site.token).get(`/projects/${project.id}/drawings/review`)).status).toBe(403)
    expect((await api(consultantElec.token).get(`/projects/${project.id}/drawings/review`)).status).toBe(403)
  })
  it('an Admin approves someone else’s upload, but not their own', async () => {
    const theirs = await uploadDrawing(consultant, project, newDrawing('S-ADM-1', structural))
    const res = await api(admin.token).post(`/revisions/${theirs.revisionId}/approve`, {})
    expect(res.body.data?.status).toBe('gfc')
    expect((await gfcOf(theirs.documentId)).id).toBe(theirs.revisionId)
    const own = await uploadDrawing(admin, project, newDrawing('S-ADM-2', structural))
    expect((await api(admin.token).post(`/revisions/${own.revisionId}/approve`, {})).status).toBe(403)
  })
  it('the consultant cannot approve their own upload', async () => {
    expect((await api(consultant.token).post(`/revisions/${first.revisionId}/approve`, {})).status).toBe(403)
  })
  it('rejecting needs a real comment', async () => {
    const res = await api(architect.token).post(`/revisions/${first.revisionId}/reject`, { comment: 'no' })
    expect(res.status).toBe(400)
  })
  it('rejects with a comment the consultant can read', async () => {
    const res = await api(architect.token).post(`/revisions/${first.revisionId}/reject`, { comment: 'Beam B4 depth does not match the architectural section.' })
    expect(res.body.data.status).toBe('rejected')
    const mine = await api(consultant.token).get(`/projects/${project.id}/drawings/mine`)
    const row = mine.body.data.find((r) => r.id === first.revisionId)
    expect(row).toMatchObject({ status: 'rejected', reviewComment: 'Beam B4 depth does not match the architectural section.' })
    const approval = await prisma.approval.findFirst({ where: { entityId: first.revisionId } })
    expect(approval.status).toBe('rejected')
  })
  it('the resubmission is V2 and linked to the rejected V1', async () => {
    second = await uploadDrawing(consultant, project, { target: 'new_revision', documentId: first.documentId })
    expect(second.revisionLabel).toBe('V2')
    const revision = await prisma.documentRevision.findUnique({ where: { id: second.revisionId } })
    expect(revision.resubmissionOfId).toBe(first.revisionId)
  })
  it('approving makes it GFC and the site team can see it', async () => {
    const res = await api(architect.token).post(`/revisions/${second.revisionId}/approve`, { comment: 'Good to go.' })
    expect(res.body.data.status).toBe('gfc')
    expect((await gfcOf(first.documentId)).id).toBe(second.revisionId)
    const list = await api(site.token).get(`/projects/${project.id}/drawings`)
    expect(list.body.data.find((d) => d.id === first.documentId).currentGfc.revisionLabel).toBe('V2')
    const comments = await api(consultant.token).get(`/revisions/${second.revisionId}/comments`)
    expect(comments.body.data.map((c) => c.action)).toEqual(['approved'])
  })
  it('deciding twice is refused', async () => {
    const res = await api(architect.token).post(`/revisions/${second.revisionId}/reject`, { comment: 'Changed my mind about this one.' })
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('ALREADY_DECIDED')
  })
})

describe('approval replaces the previous GFC', () => {
  it('supersedes the old GFC in the same step', async () => {
    const v1 = await uploadDrawing(architect, project, newDrawing('S-2', structural))
    const v2 = await uploadDrawing(consultant, project, { target: 'new_revision', documentId: v1.documentId })
    await api(pa.token).post(`/revisions/${v2.revisionId}/approve`, {})
    const statuses = (await prisma.documentRevision.findMany({ where: { documentId: v1.documentId }, orderBy: { revisionNo: 'asc' } })).map((r) => r.status)
    expect(statuses).toEqual(['superseded', 'gfc'])
  })
  it('refuses to approve an older version once a newer GFC exists', async () => {
    const v1 = await uploadDrawing(consultant, project, newDrawing('S-3', structural))
    await uploadDrawing(architect, project, { target: 'new_revision', documentId: v1.documentId }) // V2 GFC by the Architect
    const res = await api(architect.token).post(`/revisions/${v1.revisionId}/approve`, {})
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('STALE_REVISION')
  })
  it('two Architects approving at once: exactly one succeeds', async () => {
    const v1 = await uploadDrawing(consultant, project, newDrawing('S-4', structural))
    const results = await Promise.all([architect, architect2].map((a) => api(a.token).post(`/revisions/${v1.revisionId}/approve`, {})))
    expect(results.map((r) => r.status).sort()).toEqual([200, 409])
    const gfcCount = await prisma.documentRevision.count({ where: { documentId: v1.documentId, status: 'gfc' } })
    expect(gfcCount).toBe(1)
  })
})

describe('withdraw and visibility', () => {
  it('the uploader can withdraw before a decision; others cannot', async () => {
    const v1 = await uploadDrawing(consultant, project, newDrawing('S-5', structural))
    expect((await api(architect.token).post(`/revisions/${v1.revisionId}/withdraw`)).status).toBe(403)
    const res = await api(consultant.token).post(`/revisions/${v1.revisionId}/withdraw`)
    expect(res.body.data.status).toBe('withdrawn')
    const approval = await prisma.approval.findFirst({ where: { entityId: v1.revisionId } })
    expect(approval.status).toBe('returned')
  })
  it('people who may not see a version get “not found”, not a hint it exists', async () => {
    const v1 = await uploadDrawing(consultant, project, newDrawing('S-6', structural))
    expect((await api(site.token).get(`/revisions/${v1.revisionId}/comments`)).status).toBe(404)
    expect((await api(consultantElec.token).post(`/revisions/${v1.revisionId}/approve`, {})).status).toBe(404)
  })
  it('an Architect may approve their own submission (client decision)', async () => {
    const own = await uploadDrawing(architect, project, newDrawing('S-7', structural, { issueStatusKey: 'under_review' }))
    expect(own.revisionStatus).toBe('under_review')
    const res = await api(architect.token).post(`/revisions/${own.revisionId}/approve`, {})
    expect(res.status).toBe(200)
  })
  it('consultants in another discipline do not see the drawing at all', async () => {
    const list = await api(consultantElec.token).get(`/projects/${project.id}/drawings`)
    expect(list.body.data.every((d) => d.discipline.key === 'electrical')).toBe(true)
    await uploadDrawing(consultantElec, project, newDrawing('E-1', electrical))
    const mine = await api(consultantElec.token).get(`/projects/${project.id}/drawings/mine`)
    expect(mine.body.data).toHaveLength(1)
  })
})
