import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fakeState } from '../src/integrations/storage/fakeStorage.js'
import { open } from '../src/lib/secretBox.js'
import { discipline, newDrawing, pdf, uploadDrawing } from './drawingHelpers.js'
import { addMember, api, app, makeProject, makeUser, prisma } from './helpers.js'

/** Several Google accounts on one project: choosing, uploading, opening, full, revoked, disconnecting. */
const GB = 1024 ** 3
let pa, admin, architect, project, architectural
let counter = 0
const account = (name) => `${name}${Date.now().toString(36)}${counter++}`

beforeAll(async () => {
  pa = await makeUser({ globalRole: 'principal_admin' })
  admin = await makeUser({ globalRole: 'admin' })
  architect = await makeUser()
  architectural = await discipline('architectural')
})
afterAll(() => prisma.$disconnect())

const base = (p) => `/projects/${p.id}/storage`
const rows = (p) => prisma.projectStorageConnection.findMany({ where: { projectId: p.id }, orderBy: { createdAt: 'asc' } })
const status = async (user, p) => (await api(user.token).get(base(p))).body.data

async function connect(p, subject, { user = pa, connectionId } = {}) {
  const start = await api(user.token).post(`${base(p)}/google/connect`, { connectionId })
  if (start.status !== 200) return { status: start.status }
  const state = new URL(start.body.data.authUrl).searchParams.get('state')
  const res = await request(app).get('/api/v1/storage/google/callback').query({ state, code: `fake:${subject}:${subject}@example.test` })
  const url = new URL(res.headers.location)
  return { status: res.status, storage: url.searchParams.get('storage'), reason: url.searchParams.get('reason') }
}

async function openRevision(user, revisionId) {
  const ticket = await api(user.token).post(`/revisions/${revisionId}/file-ticket`, { disposition: 'attachment' })
  if (ticket.status !== 200) return ticket
  return request(app).get(`/api/v1${ticket.body.data.path}`).buffer(true).parse((r, done) => {
    const parts = []
    r.on('data', (c) => parts.push(c)).on('end', () => done(null, Buffer.concat(parts)))
  })
}

async function freshProject(...subjects) {
  const p = await makeProject()
  await addMember(p, architect.user, 'architect')
  for (const subject of subjects) expect((await connect(p, subject)).storage).toBe('connected')
  return p
}

describe('connecting several accounts', () => {
  let first, second
  beforeAll(async () => {
    first = account('first')
    second = account('second')
    project = await freshProject(first, second)
  })

  it('keeps the first account as Primary and adds the second beside it', async () => {
    const [a, b] = await rows(project)
    expect([a.isPrimary, b.isPrimary]).toEqual([true, false])
    expect(a.rootFolderId).not.toBe(b.rootFolderId)
    expect([a.status, b.status]).toEqual(['connected', 'connected'])
  })

  it('does not add the same account twice, and keeps its folders', async () => {
    const before = await rows(project)
    expect(await connect(project, second)).toMatchObject({ storage: 'connected', reason: 'ALREADY_CONNECTED' })
    const after = await rows(project)
    expect(after).toHaveLength(2)
    expect(after[1].rootFolderId).toBe(before[1].rootFolderId)
  })

  it('allows one Primary only, also when two people change it at once', async () => {
    const [a, b] = await rows(project)
    await Promise.all([a, b, a, b].map((c) => api(pa.token).post(`${base(project)}/connections/${c.id}/primary`)))
    expect((await rows(project)).filter((c) => c.isPrimary)).toHaveLength(1)
    await expect(prisma.projectStorageConnection.updateMany({ where: { projectId: project.id }, data: { isPrimary: true } })).rejects.toThrow()
    await api(pa.token).post(`${base(project)}/connections/${a.id}/primary`)
  })

  it('never shows tokens or Google ids', async () => {
    expect(JSON.stringify(await status(pa, project))).not.toMatch(/refresh-|encryptedToken|accountSubject|rootFolderId/)
  })

  it('does not reach a connection through another project', async () => {
    const other = await freshProject(account('other'))
    const [foreign] = await rows(other)
    for (const [method, path, body] of [
      ['post', '/primary'],
      ['post', '/check'],
      ['patch', '', { acceptsUploads: false }],
      ['delete', '', { confirmCode: project.code }],
    ]) {
      expect((await api(pa.token)[method](`${base(project)}/connections/${foreign.id}${path}`, body)).status).toBe(404)
    }
    expect((await connect(project, account('x'), { connectionId: foreign.id })).status).toBe(404)
  })
})

describe('uploads and downloads', () => {
  let a, b, oldRevision, newRevision, documentId
  const oldBytes = pdf(4096)
  const newBytes = Buffer.concat([pdf(4096), Buffer.from('second')])

  beforeAll(async () => {
    project = await freshProject(account('up1'), account('up2'))
    ;[a, b] = await rows(project)
  })

  it('stores new files in the Primary and records where', async () => {
    const done = await uploadDrawing(architect, project, newDrawing('A-1', architectural), oldBytes)
    documentId = done.documentId
    oldRevision = await prisma.documentRevision.findUnique({ where: { id: done.revisionId } })
    expect(oldRevision.storageConnectionId).toBe(a.id)
    expect(oldRevision.driveFolderId).toBeTruthy()
    expect(fakeState.files.get(oldRevision.driveFileId).owner).toBe(a.accountSubject)
  })

  it('sends only later uploads to a new Primary, as a new version of the same drawing', async () => {
    expect((await api(pa.token).post(`${base(project)}/connections/${b.id}/primary`)).status).toBe(200)
    const done = await uploadDrawing(architect, project, { target: 'new_revision', documentId }, newBytes)
    newRevision = await prisma.documentRevision.findUnique({ where: { id: done.revisionId } })
    expect(newRevision.storageConnectionId).toBe(b.id)
    expect((await prisma.documentRevision.findUnique({ where: { id: oldRevision.id } })).storageConnectionId).toBe(a.id)
  })

  it('opens each version from its own account', async () => {
    expect((await openRevision(pa, oldRevision.id)).body.equals(oldBytes)).toBe(true)
    expect((await openRevision(pa, newRevision.id)).body.equals(newBytes)).toBe(true)
    expect(await prisma.documentRevision.count({ where: { documentId } })).toBe(2)
  })

  it('keeps old files opening after new uploads are turned off for their account', async () => {
    expect((await api(pa.token).patch(`${base(project)}/connections/${a.id}`, { acceptsUploads: false })).status).toBe(200)
    expect((await openRevision(pa, oldRevision.id)).body.equals(oldBytes)).toBe(true)
    await expect(uploadDrawing(pa, project, newDrawing('A-2', architectural, { storageConnectionId: a.id }))).rejects.toThrow()
    expect((await api(pa.token).patch(`${base(project)}/connections/${b.id}`, { acceptsUploads: false })).status).toBe(409)
    await api(pa.token).patch(`${base(project)}/connections/${a.id}`, { acceptsUploads: true })
  })

  it('lets only a storage manager pick another account for an upload', async () => {
    const res = await api(architect.token).post(`/projects/${project.id}/uploads`, { ...newDrawing('A-3', architectural), fileName: 'a.pdf', size: 4096, storageConnectionId: a.id })
    expect(res.status).toBe(403)
    const done = await uploadDrawing(pa, project, newDrawing('A-3', architectural, { storageConnectionId: a.id }))
    expect((await prisma.documentRevision.findUnique({ where: { id: done.revisionId } })).storageConnectionId).toBe(a.id)
  })

  it('refuses to disconnect an account that holds files', async () => {
    const primary = await api(pa.token).delete(`${base(project)}/connections/${b.id}`, { confirmCode: project.code })
    expect(primary.status).toBe(409)
    const res = await api(pa.token).delete(`${base(project)}/connections/${a.id}`, { confirmCode: project.code })
    expect(res.body.error.code).toBe('STORAGE_IN_USE')
    expect((await openRevision(pa, oldRevision.id)).status).toBe(200)
  })

  it('when one account is revoked, only its files stop, until the same account reconnects', async () => {
    const row = await prisma.projectStorageConnection.findUnique({ where: { id: a.id } })
    fakeState.revoked.add(open(row.encryptedToken))
    expect((await openRevision(pa, oldRevision.id)).status).toBe(503)
    expect((await openRevision(pa, newRevision.id)).status).toBe(200)
    expect((await prisma.projectStorageConnection.findUnique({ where: { id: a.id } })).status).toBe('needs_reconnect')

    expect((await connect(project, account('wrong'), { connectionId: a.id })).reason).toBe('ACCOUNT_MISMATCH')
    expect((await rows(project))).toHaveLength(2)
    expect((await connect(project, a.accountSubject, { connectionId: a.id })).storage).toBe('connected')
    expect((await openRevision(pa, oldRevision.id)).body.equals(oldBytes)).toBe(true)
  })

  it('moves a drawing with versions in two accounts to the Trash and back', async () => {
    expect((await api(pa.token).post(`/drawings/${documentId}/archive`, { confirmGfc: true })).status).toBe(200)
    expect((await api(pa.token).post(`/drawings/${documentId}/trash`, { reason: 'Uploaded by mistake', confirmText: 'A-1' })).status).toBe(200)
    const files = () => [oldRevision, newRevision].map((r) => fakeState.files.get(r.driveFileId).trashed)
    expect(files()).toEqual([true, true])
    expect((await api(pa.token).post(`/drawings/${documentId}/recover`)).body.data.filesRecovered).toBe(2)
    expect(files()).toEqual([false, false])
  })
})

describe('full account', () => {
  it('refuses clearly, records nothing, and works after switching the Primary', async () => {
    const p = await freshProject(account('full1'), account('full2'))
    const [a, b] = await rows(p)
    fakeState.quotaOf.set(a.accountSubject, { limit: 15 * GB, usage: 15 * GB })
    await api(pa.token).post(`${base(p)}/connections/${a.id}/check`)
    expect(await status(pa, p)).toMatchObject({ storageLevel: 'full', connections: [{ quota: { level: 'full', availableBytes: 0 } }, { quota: { level: 'ok' } }] })

    const failed = await uploadDrawing(architect, p, newDrawing('F-1', architectural)).catch((e) => e.response)
    expect([failed.status, failed.body.error.code]).toEqual([507, 'STORAGE_FULL'])
    expect(await prisma.document.count({ where: { projectId: p.id } })).toBe(0)

    await api(pa.token).post(`${base(p)}/connections/${b.id}/primary`)
    const done = await uploadDrawing(architect, p, newDrawing('F-1', architectural))
    expect((await prisma.documentRevision.findUnique({ where: { id: done.revisionId } })).storageConnectionId).toBe(b.id)
  })

  it('reports Google refusing for space even when the last figures looked fine', async () => {
    const p = await freshProject(account('full3'))
    const [a] = await rows(p)
    fakeState.full.add(a.accountSubject)
    const failed = await uploadDrawing(architect, p, newDrawing('F-2', architectural)).catch((e) => e.response)
    expect(failed.body.error.code).toBe('STORAGE_FULL')
    expect(await prisma.uploadSession.count({ where: { projectId: p.id } })).toBe(0)
  })

  it('shows an account whose limit Google does not report', async () => {
    const p = await freshProject(account('nolimit'))
    const [a] = await rows(p)
    fakeState.quotaOf.set(a.accountSubject, { limit: null, usage: GB })
    await api(pa.token).post(`${base(p)}/connections/${a.id}/check`)
    expect((await status(pa, p)).connections[0].quota).toMatchObject({ limitBytes: null, availableBytes: null, usedPct: null })
  })
})

describe('disconnecting', () => {
  it('does not cut off another project that uses the same Google account', async () => {
    const shared = account('shared')
    const one = await freshProject(shared)
    const two = await freshProject(shared)
    const [c] = await rows(one)
    expect((await api(pa.token).delete(`${base(one)}/connections/${c.id}`, { confirmCode: one.code })).status).toBe(200)
    const done = await uploadDrawing(architect, two, newDrawing('S-1', architectural))
    expect((await openRevision(pa, done.revisionId)).status).toBe(200)

    const [last] = await rows(await freshProject(account('alone')))
    const p = await prisma.project.findUnique({ where: { id: last.projectId } })
    const token = open(last.encryptedToken)
    await api(pa.token).delete(`${base(p)}/connections/${last.id}`, { confirmCode: p.code })
    expect(fakeState.revoked.has(token)).toBe(true)
  })

  it('does not cut off a shared account when a wrong account is used to reconnect', async () => {
    const shared = account('shared')
    const one = await freshProject(account('own'))
    const two = await freshProject(shared)
    const [c] = await rows(one)
    expect((await connect(one, shared, { connectionId: c.id })).reason).toBe('ACCOUNT_MISMATCH')
    const done = await uploadDrawing(architect, two, newDrawing('S-2', architectural))
    expect((await openRevision(pa, done.revisionId)).status).toBe(200)
  })

  it('refuses while an upload has reached Google but is not recorded yet', async () => {
    const p = await freshProject(account('race'))
    const [c] = await rows(p)
    const data = pdf(4096)
    const start = await api(architect.token).post(`/projects/${p.id}/uploads`, { ...newDrawing('R-1', architectural), fileName: 'a.pdf', size: data.length })
    const { uploadId } = start.body.data
    await request(app).put(`/api/v1/uploads/${uploadId}`).set('Authorization', `Bearer ${architect.token}`).set('Content-Type', 'application/octet-stream').set('Content-Range', `bytes 0-${data.length - 1}/${data.length}`).send(data)
    expect((await api(pa.token).delete(`${base(p)}/connections/${c.id}`, { confirmCode: p.code })).body.error.code).toBe('STORAGE_IN_USE')
    expect((await api(architect.token).post(`/uploads/${uploadId}/complete`)).status).toBe(200)
  })

  it('makes a newly connected account the Primary after the old one was disconnected', async () => {
    const p = await freshProject(account('gone'))
    const [c] = await rows(p)
    await api(pa.token).delete(`${base(p)}/connections/${c.id}`, { confirmCode: p.code })
    expect((await connect(p, account('next'))).storage).toBe('connected')
    expect((await rows(p)).map((r) => [r.status, r.isPrimary])).toEqual([['disconnected', false], ['connected', true]])
  })
})

describe('older files without a recorded account', () => {
  it('asks Google which account holds the file and never guesses', async () => {
    const p = await freshProject(account('old1'), account('old2'))
    const [a, b] = await rows(p)
    const done = await uploadDrawing(architect, p, newDrawing('O-1', architectural))
    await api(pa.token).post(`${base(p)}/connections/${b.id}/primary`)
    const forget = () => prisma.documentRevision.update({ where: { id: done.revisionId }, data: { storageConnectionId: null } })
    const recorded = async () => (await prisma.documentRevision.findUnique({ where: { id: done.revisionId } })).storageConnectionId

    await forget()
    expect((await status(pa, p)).unverifiedFiles).toBe(1)
    expect((await api(pa.token).delete(`${base(p)}/connections/${a.id}`, { confirmCode: p.code })).body.error.code).toBe('STORAGE_UNVERIFIED_FILES')
    await api(pa.token).post(`${base(p)}/connections/${b.id}/check`)
    expect(await recorded()).toBeNull()
    await api(pa.token).post(`${base(p)}/connections/${a.id}/check`)
    expect(await recorded()).toBe(a.id)

    await forget()
    expect((await openRevision(pa, done.revisionId)).status).toBe(200)
    expect(await recorded()).toBe(a.id)

    await forget()
    const { driveFileId } = await prisma.documentRevision.findUnique({ where: { id: done.revisionId } })
    fakeState.files.get(driveFileId).owner = 'someone-else'
    expect((await openRevision(pa, done.revisionId)).status).toBe(503)
    expect(await recorded()).toBeNull()
  })
})

describe('who may manage storage', () => {
  const setOverride = (user, p, memberId, effect) =>
    api(user.token).put(`/projects/${p.id}/members/${memberId}/permissions`, { overrides: effect ? [{ permissionKey: 'projects.manage_storage', effect }] : [] })

  it('gives an Admin access only when a Principal Admin grants it, and takes it back', async () => {
    const p = await freshProject(account('perm'))
    const member = await addMember(p, admin.user)
    expect((await connect(p, account('no'), { user: admin })).status).toBe(403)
    expect((await status(admin, p)).connections).toBeUndefined()

    expect((await setOverride(admin, p, member.id, 'allow')).status).toBe(403)
    expect((await setOverride(pa, p, member.id, 'allow')).status).toBe(200)
    expect((await connect(p, account('yes'), { user: admin })).storage).toBe('connected')
    expect((await status(admin, p)).connections).toHaveLength(2)

    const elsewhere = await freshProject(account('perm'))
    expect((await connect(elsewhere, account('no'), { user: admin })).status).toBe(403)

    expect((await setOverride(pa, p, member.id, null)).status).toBe(200)
    expect((await connect(p, account('no'), { user: admin })).status).toBe(403)
  })

  it('stops an Admin handing it out through a role', async () => {
    const make = (user) => api(user.token).post('/roles', { name: `Storage ${account('r')}`, scope: 'project', permissionKeys: ['projects.view', 'projects.manage_storage'] })
    expect((await make(admin)).status).toBe(403)
    const role = (await make(pa)).body.data
    const p = await makeProject()
    const someone = await makeUser()
    expect((await api(admin.token).post(`/projects/${p.id}/members`, { userId: someone.user.id, roleId: role.id })).status).toBe(403)
    expect((await api(pa.token).post(`/projects/${p.id}/members`, { userId: someone.user.id, roleId: role.id })).status).toBeLessThan(300)
  })

  it('stops the callback when access was withdrawn after Google opened', async () => {
    const p = await freshProject(account('late'))
    const member = await addMember(p, admin.user)
    await setOverride(pa, p, member.id, 'allow')
    const start = await api(admin.token).post(`${base(p)}/google/connect`)
    await setOverride(pa, p, member.id, null)
    const state = new URL(start.body.data.authUrl).searchParams.get('state')
    const res = await request(app).get('/api/v1/storage/google/callback').query({ state, code: 'fake:late-x:late@example.test' })
    expect(new URL(res.headers.location).searchParams.get('reason')).toBe('FORBIDDEN')
  })
})
