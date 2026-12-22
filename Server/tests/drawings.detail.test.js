import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { connectStorage, discipline, newDrawing, uploadDrawing } from './drawingHelpers.js'
import { addMember, api, makeProject, makeUser, prisma } from './helpers.js'

let pa, architect, consultant, site, outsider, project, structural, electrical, gfc, pending, electricalDrawing

const page = (user, id) => api(user.token).get(`/drawings/${id}`)

beforeAll(async () => {
  pa = await makeUser({ globalRole: 'principal_admin' })
  architect = await makeUser()
  consultant = await makeUser()
  site = await makeUser()
  outsider = await makeUser()
  project = await makeProject()
  await addMember(project, architect.user, 'architect')
  await addMember(project, consultant.user, 'consultant', ['structural'])
  await addMember(project, site.user, 'site_team')
  structural = await discipline('structural')
  electrical = await discipline('electrical')
  await connectStorage(pa, project)

  // S-1: V1 GFC, V2 GFC (V1 superseded), V3 by the consultant rejected with a comment.
  gfc = await uploadDrawing(architect, project, newDrawing('S-1', structural))
  await uploadDrawing(architect, project, { target: 'new_revision', documentId: gfc.documentId })
  const v3 = await uploadDrawing(consultant, project, { target: 'new_revision', documentId: gfc.documentId })
  await api(architect.token).post(`/revisions/${v3.revisionId}/reject`, { comment: 'Please add the beam schedule.' })

  // S-2: only under review.
  pending = await uploadDrawing(consultant, project, newDrawing('S-2', structural))
  // E-1: electrical GFC, outside the consultant's disciplines.
  electricalDrawing = await uploadDrawing(architect, project, newDrawing('E-1', electrical))
})

afterAll(() => prisma.$disconnect())

describe('drawing page', () => {
  it('the Principal Admin sees every version, can open old ones, and sees the activity', async () => {
    const res = await page(pa, gfc.documentId)
    expect(res.status).toBe(200)
    const d = res.body.data
    expect(d.docNumber).toBe('S-1')
    expect(d.project.code).toBe(project.code)
    expect(d.currentGfc.revisionLabel).toBe('V2')
    expect(d.revisions.map((r) => [r.revisionLabel, r.status])).toEqual([
      ['V3', 'rejected'],
      ['V2', 'gfc'],
      ['V1', 'superseded'],
    ])
    expect(d.revisions.find((r) => r.revisionLabel === 'V1').canOpen).toBe(true)
    expect(d.revisions[0].comments[0]).toMatchObject({ action: 'rejected', comment: 'Please add the beam schedule.' })
    expect(d.activity.length).toBeGreaterThanOrEqual(4)
    expect(JSON.stringify(d)).not.toMatch(/driveFileId|fake-file/)
  })

  it('the site team sees the GFC history as labels only, no unreleased work and no activity', async () => {
    const d = (await page(site, gfc.documentId)).body.data
    expect(d.revisions.map((r) => r.revisionLabel)).toEqual(['V2', 'V1'])
    expect(d.revisions.find((r) => r.revisionLabel === 'V2').canOpen).toBe(true)
    expect(d.revisions.find((r) => r.revisionLabel === 'V1').canOpen).toBe(false)
    expect(d.activity).toBeNull()
    expect(d.actions.uploadRevision).toBe(false)
  })

  it('the consultant sees their own rejected version and the reviewer’s comment', async () => {
    const d = (await page(consultant, gfc.documentId)).body.data
    const mine = d.revisions.find((r) => r.revisionLabel === 'V3')
    expect(mine.status).toBe('rejected')
    expect(mine.reviewComment).toBe('Please add the beam schedule.')
    expect(mine.canOpen).toBe(true)
  })

  it('a drawing still under review is hidden from the site team (not found)', async () => {
    expect((await page(site, pending.documentId)).status).toBe(404)
    const reviewer = (await page(architect, pending.documentId)).body.data
    expect(reviewer.currentGfc).toBeNull()
    expect(reviewer.revisions[0]).toMatchObject({ status: 'under_review', canDecide: true })
  })

  it('discipline limits apply: the structural consultant cannot open an electrical drawing', async () => {
    expect((await page(consultant, electricalDrawing.documentId)).status).toBe(404)
  })

  it('people outside the project and unknown ids get not found', async () => {
    expect((await page(outsider, gfc.documentId)).status).toBe(404)
    expect((await page(pa, '00000000-0000-4000-8000-000000000000')).status).toBe(404)
    expect((await page(pa, 'not-an-id')).status).toBe(400)
  })
})
