import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { connectStorage, discipline, newDrawing, pdf, uploadDrawing } from './drawingHelpers.js'
import { addMember, api, app, makeProject, makeUser, prisma } from './helpers.js'

let pa, architect, consultant, site, client, outsider, project, structural, v1, v2, pending

const open = (path) => request(app).get(`/api/v1${path}`).buffer(true).parse((res, cb) => {
  const chunks = []
  res.on('data', (c) => chunks.push(c))
  res.on('end', () => cb(null, Buffer.concat(chunks)))
})

beforeAll(async () => {
  pa = await makeUser({ globalRole: 'principal_admin' })
  architect = await makeUser()
  consultant = await makeUser()
  site = await makeUser()
  client = await makeUser()
  outsider = await makeUser()
  project = await makeProject()
  await addMember(project, architect.user, 'architect')
  await addMember(project, consultant.user, 'consultant', ['structural'])
  await addMember(project, site.user, 'site_team')
  await addMember(project, client.user, 'client')
  structural = await discipline('structural')
  await connectStorage(pa, project)
  v1 = await uploadDrawing(architect, project, newDrawing('S-1', structural), pdf(10_000))
  v2 = await uploadDrawing(architect, project, { target: 'new_revision', documentId: v1.documentId }, pdf(12_000))
  pending = await uploadDrawing(consultant, project, newDrawing('S-2', structural))
})

afterAll(() => prisma.$disconnect())

describe('opening files', () => {
  it('the site team can download the current GFC through a one-time link', async () => {
    const ticket = await api(site.token).post(`/revisions/${v2.revisionId}/file-ticket`, { disposition: 'attachment' })
    expect(ticket.status).toBe(200)
    expect(ticket.body.data.path).toMatch(/^\/files\//)
    const file = await open(ticket.body.data.path)
    expect(file.status).toBe(200)
    expect(file.headers['content-disposition']).toMatch(/^attachment; filename="plan.pdf"/)
    expect(file.headers['cache-control']).toBe('private, no-store')
    expect(file.body.length).toBe(12_000)
    const log = await prisma.activityLog.findFirst({ where: { action: 'drawing.downloaded', actorId: site.user.id } })
    expect(log).not.toBeNull()
  })
  it('a copied link does not work a second time', async () => {
    const ticket = await api(site.token).post(`/revisions/${v2.revisionId}/file-ticket`, {})
    expect((await open(ticket.body.data.path)).status).toBe(200)
    const again = await open(ticket.body.data.path)
    expect(again.status).toBe(410)
    expect(again.text ?? again.body.toString()).toMatch(/no longer works/)
  })
  it('an expired link does not work', async () => {
    const ticket = await api(site.token).post(`/revisions/${v2.revisionId}/file-ticket`, {})
    await prisma.fileAccessTicket.updateMany({ where: { userId: site.user.id, usedAt: null }, data: { expiresAt: new Date(Date.now() - 1000) } })
    expect((await open(ticket.body.data.path)).status).toBe(410)
  })
  it('a client sees V1 exists but cannot open it (history is for PA and Admin)', async () => {
    const res = await api(client.token).post(`/revisions/${v1.revisionId}/file-ticket`, {})
    expect(res.status).toBe(403)
    expect((await api(client.token).post(`/revisions/${v2.revisionId}/file-ticket`, {})).status).toBe(200)
  })
  it('the Principal Admin can open superseded versions', async () => {
    expect((await api(pa.token).post(`/revisions/${v1.revisionId}/file-ticket`, {})).status).toBe(200)
  })
  it('the site team cannot open work under review; outsiders get not found', async () => {
    expect((await api(site.token).post(`/revisions/${pending.revisionId}/file-ticket`, {})).status).toBe(404)
    expect((await api(outsider.token).post(`/revisions/${v2.revisionId}/file-ticket`, {})).status).toBe(404)
  })
  it('the reviewer can open work under review inline', async () => {
    const ticket = await api(architect.token).post(`/revisions/${pending.revisionId}/file-ticket`, { disposition: 'inline' })
    const file = await open(ticket.body.data.path)
    expect(file.headers['content-disposition']).toMatch(/^inline/)
    expect(file.headers['content-type']).toBe('application/pdf')
  })
  it('access removed after the link was made: the link stops working', async () => {
    const ticket = await api(site.token).post(`/revisions/${v2.revisionId}/file-ticket`, {})
    await prisma.projectMember.deleteMany({ where: { projectId: project.id, userId: site.user.id } })
    expect((await open(ticket.body.data.path)).status).toBe(403)
  })
  it('a made-up link is refused', async () => {
    expect((await open('/files/abcdefghijklmnopqrstuvwxyz012345')).status).toBe(410)
  })
})
