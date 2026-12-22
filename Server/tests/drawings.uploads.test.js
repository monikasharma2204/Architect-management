import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fakeState } from '../src/integrations/storage/fakeStorage.js'
import { addMember, api, app, makeProject, makeUser, prisma } from './helpers.js'

let pa, admin, architect, consultant, site, outsider, project, structural, electrical

const KB = 1024
const pdf = (size = 300 * KB) => Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(size - 9, 7)])

const sendChunk = (token, uploadId, data, start, total) =>
  request(app)
    .put(`/api/v1/uploads/${uploadId}`)
    .set('Authorization', `Bearer ${token}`)
    .set('Content-Type', 'application/octet-stream')
    .set('Content-Range', `bytes ${start}-${start + data.length - 1}/${total}`)
    .send(data)

/** Runs the whole upload: start, chunks of 256 KB, complete. Returns each step's response. */
async function upload(user, body, data = pdf()) {
  const start = await api(user.token).post(`/projects/${project.id}/uploads`, { size: data.length, fileName: 'plan.pdf', ...body })
  if (start.status !== 200) return { start }
  const { uploadId } = start.body.data
  let offset = 0
  while (offset < data.length) {
    const piece = data.subarray(offset, offset + 256 * KB)
    const res = await sendChunk(user.token, uploadId, piece, offset, data.length)
    if (res.status !== 200) return { start, chunk: res, uploadId }
    offset = res.body.data.receivedBytes
  }
  const complete = await api(user.token).post(`/uploads/${uploadId}/complete`)
  return { start, complete, uploadId }
}

const newDrawing = (number, discipline = structural, extra = {}) => ({
  target: 'new_drawing',
  drawing: { docNumber: number, title: `Drawing ${number}`, disciplineId: discipline.id },
  ...extra,
})

async function connectStorage(target) {
  const start = await api(pa.token).post(`/projects/${target.id}/storage/google/connect`)
  const state = new URL(start.body.data.authUrl).searchParams.get('state')
  await request(app).get('/api/v1/storage/google/callback').query({ state, code: 'fake:acct-up:up@example.test' })
}

beforeAll(async () => {
  pa = await makeUser({ globalRole: 'principal_admin' })
  admin = await makeUser({ globalRole: 'admin' })
  architect = await makeUser()
  consultant = await makeUser()
  site = await makeUser()
  outsider = await makeUser()
  project = await makeProject()
  await addMember(project, architect.user, 'architect')
  await addMember(project, consultant.user, 'consultant', ['structural'])
  await addMember(project, site.user, 'site_team')
  structural = await prisma.discipline.findUnique({ where: { key: 'structural' } })
  electrical = await prisma.discipline.findUnique({ where: { key: 'electrical' } })
  await connectStorage(project)
})

afterAll(() => prisma.$disconnect())

describe('checks before any byte is sent', () => {
  it('refuses when the project has no Google Drive', async () => {
    const bare = await makeProject()
    await addMember(bare, architect.user, 'architect')
    const res = await api(architect.token).post(`/projects/${bare.id}/uploads`, { ...newDrawing('X-1'), fileName: 'a.pdf', size: 1000 })
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('STORAGE_NOT_CONNECTED')
  })
  it('refuses a file type that is not allowed', async () => {
    const res = await api(architect.token).post(`/projects/${project.id}/uploads`, { ...newDrawing('X-2'), fileName: 'virus.exe', size: 1000 })
    expect(res.body.error.code).toBe('FILE_TYPE_NOT_ALLOWED')
  })
  it('refuses a file over the limit', async () => {
    const res = await api(architect.token).post(`/projects/${project.id}/uploads`, { ...newDrawing('X-3'), fileName: 'big.pdf', size: 101 * 1024 * KB })
    expect(res.body.error.code).toBe('FILE_TOO_LARGE')
  })
  it('refuses a consultant outside their disciplines, and outsiders', async () => {
    const res = await api(consultant.token).post(`/projects/${project.id}/uploads`, { ...newDrawing('E-1', electrical), fileName: 'a.pdf', size: 1000 })
    expect(res.status).toBe(403)
    const out = await api(outsider.token).post(`/projects/${project.id}/uploads`, { ...newDrawing('S-9'), fileName: 'a.pdf', size: 1000 })
    expect(out.status).toBe(403)
  })
  it('refuses site team uploads', async () => {
    const res = await api(site.token).post(`/projects/${project.id}/uploads`, { ...newDrawing('S-8'), fileName: 'a.pdf', size: 1000 })
    expect(res.status).toBe(403)
  })
  it('refuses a renamed file on the first chunk', async () => {
    const fake = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(1000)])
    const { chunk } = await upload(architect, newDrawing('S-7'), fake)
    expect(chunk.status).toBe(400)
    expect(chunk.body.error.code).toBe('FILE_TYPE_MISMATCH')
  })
})

describe('Architect uploads go live as GFC', () => {
  let documentId
  it('creates the drawing as GFC V1 with the file in Drive', async () => {
    const { complete } = await upload(architect, newDrawing('S-101'))
    expect(complete.status).toBe(200)
    expect(complete.body.data).toMatchObject({ status: 'completed', revisionLabel: 'V1', revisionStatus: 'gfc' })
    documentId = complete.body.data.documentId
    const doc = await prisma.document.findUnique({ where: { id: documentId }, include: { currentGfcRevision: true } })
    expect(doc.currentGfcRevision.status).toBe('gfc')
    expect(fakeState.files.get(doc.currentGfcRevision.driveFileId).data.length).toBe(300 * KB)
    expect(doc.currentGfcRevision.md5Checksum).toMatch(/^[0-9a-f]{32}$/)
  })
  it('shows it to the site team at once', async () => {
    const res = await api(site.token).get(`/projects/${project.id}/drawings`)
    const row = res.body.data.find((d) => d.id === documentId)
    expect(row.currentGfc.revisionLabel).toBe('V1')
    expect(JSON.stringify(res.body)).not.toMatch(/driveFileId|file-[0-9a-f]{8}/)
  })
  it('a new GFC version supersedes the old one', async () => {
    const { complete } = await upload(architect, { target: 'new_revision', documentId })
    expect(complete.body.data).toMatchObject({ revisionLabel: 'V2', revisionStatus: 'gfc' })
    const revisions = await prisma.documentRevision.findMany({ where: { documentId }, orderBy: { revisionNo: 'asc' } })
    expect(revisions.map((r) => r.status)).toEqual(['superseded', 'gfc'])
    const doc = await prisma.document.findUnique({ where: { id: documentId } })
    expect(doc.currentGfcRevisionId).toBe(revisions[1].id)
  })
  it('an Architect can choose another status, which does not replace the GFC', async () => {
    const { complete } = await upload(architect, { target: 'new_revision', documentId, issueStatusKey: 'tender' })
    expect(complete.body.data.revisionStatus).toBe('issued')
    const doc = await prisma.document.findUnique({ where: { id: documentId }, include: { currentGfcRevision: true } })
    expect(doc.currentGfcRevision.revisionLabel).toBe('V2')
    const site_ = await api(site.token).get(`/projects/${project.id}/drawings`)
    const row = site_.body.data.find((d) => d.id === documentId)
    expect(row.currentGfc.revisionLabel).toBe('V2')
    expect(row.latest).toBeNull() // site never sees non-GFC work
  })
  it('refuses a drawing number already used', async () => {
    const res = await api(architect.token).post(`/projects/${project.id}/uploads`, { ...newDrawing('s-101'), fileName: 'a.pdf', size: 1000 })
    expect(res.body.error.code).toBe('DOC_NUMBER_TAKEN')
  })
})

describe('everyone else goes to Under Review', () => {
  let documentId
  it('a consultant upload waits for review and creates a Pending Approval', async () => {
    const { complete } = await upload(consultant, newDrawing('S-201', structural, { issueStatusKey: 'gfc' }))
    expect(complete.body.data.revisionStatus).toBe('under_review')
    documentId = complete.body.data.documentId
    const approval = await prisma.approval.findFirst({ where: { entityId: complete.body.data.revisionId } })
    expect(approval).toMatchObject({ entityType: 'document_revision', status: 'pending', requestedById: consultant.user.id })
  })
  it('the site team does not see it; the consultant sees their own', async () => {
    const siteList = await api(site.token).get(`/projects/${project.id}/drawings`)
    expect(siteList.body.data.find((d) => d.id === documentId)).toBeUndefined()
    const own = await api(consultant.token).get(`/projects/${project.id}/drawings`)
    expect(own.body.data.find((d) => d.id === documentId).latest.status).toBe('under_review')
  })
  it('refuses a second version while one is under review', async () => {
    const res = await api(consultant.token).post(`/projects/${project.id}/uploads`, { target: 'new_revision', documentId, fileName: 'a.pdf', size: 1000 })
    expect(res.body.error.code).toBe('REVIEW_PENDING')
  })
  it('Admin and Principal Admin uploads also go to review', async () => {
    for (const [user, number] of [[admin, 'S-301'], [pa, 'S-302']]) {
      const { complete } = await upload(user, newDrawing(number))
      expect(complete.body.data.revisionStatus).toBe('under_review')
    }
  })
})

describe('resuming and safety', () => {
  it('resumes after a dropped connection from the byte Drive really has', async () => {
    const data = pdf(600 * KB)
    const start = await api(architect.token).post(`/projects/${project.id}/uploads`, { ...newDrawing('S-401'), fileName: 'plan.pdf', size: data.length })
    const { uploadId } = start.body.data
    fakeState.keepOnly = 100 * KB // the connection drops part-way through the first chunk
    const first = await sendChunk(architect.token, uploadId, data.subarray(0, 256 * KB), 0, data.length)
    expect(first.body.data.receivedBytes).toBe(100 * KB)
    const wrong = await sendChunk(architect.token, uploadId, data.subarray(256 * KB, 512 * KB), 256 * KB, data.length)
    expect(wrong.status).toBe(409)
    expect(wrong.body.error.details.receivedBytes).toBe(100 * KB)
    const status = await api(architect.token).get(`/uploads/${uploadId}`)
    let offset = status.body.data.receivedBytes
    while (offset < data.length) {
      const end = Math.min(offset + 256 * KB, data.length)
      const res = await sendChunk(architect.token, uploadId, data.subarray(offset, end), offset, data.length)
      offset = res.body.data.receivedBytes
    }
    const complete = await api(architect.token).post(`/uploads/${uploadId}/complete`)
    const revision = await prisma.documentRevision.findUnique({ where: { id: complete.body.data.revisionId } })
    expect(fakeState.files.get(revision.driveFileId).data.equals(data)).toBe(true)
  })
  it('completing twice gives the same result and one revision', async () => {
    const { uploadId, complete } = await upload(architect, newDrawing('S-402'))
    const again = await api(architect.token).post(`/uploads/${uploadId}/complete`)
    expect(again.body.data.revisionId).toBe(complete.body.data.revisionId)
    expect(await prisma.documentRevision.count({ where: { documentId: complete.body.data.documentId } })).toBe(1)
  })
  it('nobody else can see or touch someone’s upload', async () => {
    const start = await api(architect.token).post(`/projects/${project.id}/uploads`, { ...newDrawing('S-403'), fileName: 'plan.pdf', size: 1000 })
    const { uploadId } = start.body.data
    expect((await api(pa.token).get(`/uploads/${uploadId}`)).status).toBe(404)
    expect((await sendChunk(consultant.token, uploadId, pdf(1000), 0, 1000)).status).toBe(404)
    expect((await api(pa.token).delete(`/uploads/${uploadId}`)).status).toBe(404)
    const cancel = await api(architect.token).delete(`/uploads/${uploadId}`)
    expect(cancel.body.data.status).toBe('cancelled')
  })
  it('two drawings racing for the same number: only one wins', async () => {
    const body = { ...newDrawing('S-500'), fileName: 'plan.pdf', size: 1000 }
    const a = await api(architect.token).post(`/projects/${project.id}/uploads`, body)
    const b = await api(architect.token).post(`/projects/${project.id}/uploads`, body)
    for (const id of [a.body.data.uploadId, b.body.data.uploadId]) await sendChunk(architect.token, id, pdf(1000), 0, 1000)
    const results = await Promise.all([a, b].map((r) => api(architect.token).post(`/uploads/${r.body.data.uploadId}/complete`)))
    expect(results.map((r) => r.status).sort()).toEqual([200, 409])
    expect(await prisma.document.count({ where: { projectId: project.id, docNumberKey: 'S-500' } })).toBe(1)
  })
})
