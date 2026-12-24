import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fakeState } from '../src/integrations/storage/fakeStorage.js'
import { open, sha256 } from '../src/lib/secretBox.js'
import { addMember, api, app, makeProject, makeUser, prisma } from './helpers.js'

let pa, admin, architect, site, outsider, project

beforeAll(async () => {
  pa = await makeUser({ globalRole: 'principal_admin' })
  admin = await makeUser({ globalRole: 'admin' })
  architect = await makeUser()
  site = await makeUser()
  outsider = await makeUser()
  project = await makeProject()
  await addMember(project, architect.user, 'architect')
  await addMember(project, site.user, 'site_team')
})

afterAll(() => prisma.$disconnect())

const stateFrom = (authUrl) => new URL(authUrl).searchParams.get('state')
const callback = (query) => request(app).get('/api/v1/storage/google/callback').query(query)
const outcome = (res) => {
  const url = new URL(res.headers.location)
  return { path: url.pathname, storage: url.searchParams.get('storage'), reason: url.searchParams.get('reason') }
}

async function connect(target, code) {
  const start = await api(pa.token).post(`/projects/${target.id}/storage/google/connect`)
  expect(start.status).toBe(200)
  return callback({ state: stateFrom(start.body.data.authUrl), code })
}

/** Address of the project's Primary connection, for check / disconnect. */
const primaryPath = async (target) => {
  const row = await prisma.projectStorageConnection.findFirst({ where: { projectId: target.id, isPrimary: true } })
  return `/projects/${target.id}/storage/connections/${row.id}`
}

describe('who may connect', () => {
  it('refuses Admin, project members and outsiders', async () => {
    for (const user of [admin, architect, site, outsider]) {
      const res = await api(user.token).post(`/projects/${project.id}/storage/google/connect`)
      expect(res.status).toBe(403)
    }
  })
  it('refuses an archived project', async () => {
    const archived = await makeProject({ archivedAt: new Date() })
    const res = await api(pa.token).post(`/projects/${archived.id}/storage/google/connect`)
    expect(res.status).toBe(400)
  })
})

describe('connect flow', () => {
  it('stores only a hash of the state and an encrypted verifier', async () => {
    const res = await api(pa.token).post(`/projects/${project.id}/storage/google/connect`)
    const state = stateFrom(res.body.data.authUrl)
    const row = await prisma.oAuthState.findUnique({ where: { stateHash: sha256(state) } })
    expect(row).not.toBeNull()
    expect(row.encryptedVerifier).not.toContain('verifier-')
    expect(open(row.encryptedVerifier)).toMatch(/^verifier-/)
  })

  it('connects, encrypts the token and creates the folders', async () => {
    const res = await connect(project, 'fake:acct-1:drive1@example.test')
    expect(res.status).toBe(303)
    expect(outcome(res)).toMatchObject({ path: `/projects/${project.id}`, storage: 'connected' })

    const row = await prisma.projectStorageConnection.findFirst({ where: { isPrimary: true, projectId: project.id } })
    expect(row.status).toBe('connected')
    expect(row.encryptedToken).not.toContain('refresh-')
    expect(open(row.encryptedToken)).toMatch(/^refresh-acct-1/)
    expect(row.rootFolderId).toBeTruthy()
    expect(row.folderIds.drawings && row.folderIds.documents && row.folderIds.transmittals).toBeTruthy()
    const disciplines = await prisma.discipline.count({ where: { isActive: true } })
    expect(Object.keys(row.folderIds.disciplines)).toHaveLength(disciplines)

    const log = await prisma.activityLog.findFirst({ where: { projectId: project.id, action: 'storage.connected' } })
    expect(log.actorId).toBe(pa.user.id)
  })

  it('never sends the token to the browser', async () => {
    const res = await api(pa.token).get(`/projects/${project.id}/storage`)
    expect(res.body.data).toMatchObject({ connected: true, canManage: true, connections: [{ isPrimary: true, accountEmail: 'drive1@example.test' }] })
    expect(JSON.stringify(res.body)).not.toMatch(/refresh-|encryptedToken|accountSubject/)
  })

  it('shows members connected yes/no only, and refuses outsiders', async () => {
    const member = await api(site.token).get(`/projects/${project.id}/storage`)
    expect(member.status).toBe(200)
    expect(member.body.data).toEqual({ configured: true, connected: true, status: 'connected', canManage: false, storageLevel: 'ok' })
    expect((await api(outsider.token).get(`/projects/${project.id}/storage`)).status).toBe(403)
  })

  it('refuses a state used twice, an unknown state and an expired one', async () => {
    const start = await api(pa.token).post(`/projects/${project.id}/storage/google/connect`)
    const state = stateFrom(start.body.data.authUrl)
    expect(outcome(await callback({ state, code: 'fake:acct-1:drive1@example.test' })).storage).toBe('connected')
    expect(outcome(await callback({ state, code: 'fake:acct-1:drive1@example.test' })).reason).toBe('INVALID_STATE')
    expect(outcome(await callback({ state: 'made-up', code: 'fake:x:y' })).reason).toBe('INVALID_STATE')

    const late = await api(pa.token).post(`/projects/${project.id}/storage/google/connect`)
    const lateState = stateFrom(late.body.data.authUrl)
    await prisma.oAuthState.update({ where: { stateHash: sha256(lateState) }, data: { expiresAt: new Date(Date.now() - 1000) } })
    expect(outcome(await callback({ state: lateState, code: 'fake:acct-1:drive1@example.test' })).reason).toBe('INVALID_STATE')
  })

  it('reports a cancelled Google sign-in', async () => {
    const start = await api(pa.token).post(`/projects/${project.id}/storage/google/connect`)
    const res = await callback({ state: stateFrom(start.body.data.authUrl), error: 'access_denied' })
    expect(outcome(res)).toMatchObject({ storage: 'error', reason: 'CANCELLED' })
  })

  it('keeps the folders when the same account reconnects', async () => {
    const before = await prisma.projectStorageConnection.findFirst({ where: { isPrimary: true, projectId: project.id } })
    await connect(project, 'fake:acct-1:drive1@example.test')
    const after = await prisma.projectStorageConnection.findFirst({ where: { isPrimary: true, projectId: project.id } })
    expect(after.rootFolderId).toBe(before.rootFolderId)
  })

  it('reconnects a connection only with its own Google account', async () => {
    const other = await makeProject()
    await connect(other, 'fake:acct-a:a@example.test')
    const document = await prisma.document.create({
      data: { projectId: other.id, kind: 'drawing', category: 'drawing', title: 'Plan', docNumber: 'A-1', docNumberKey: 'A-1' },
    })
    await prisma.documentRevision.create({
      data: { documentId: document.id, revisionNo: 1, revisionLabel: 'V1', status: 'gfc', fileName: 'a.pdf', driveFileId: 'drive-file-1', uploadedById: pa.user.id },
    })
    const { id: connectionId } = await prisma.projectStorageConnection.findFirst({ where: { projectId: other.id } })
    const start = await api(pa.token).post(`/projects/${other.id}/storage/google/connect`, { connectionId })
    const res = await callback({ state: stateFrom(start.body.data.authUrl), code: 'fake:acct-b:b@example.test' })
    expect(outcome(res)).toMatchObject({ storage: 'error', reason: 'ACCOUNT_MISMATCH' })
    const row = await prisma.projectStorageConnection.findFirst({ where: { isPrimary: true, projectId: other.id } })
    expect(row.accountEmail).toBe('a@example.test')
  })
})

describe('check and disconnect', () => {
  it('recreates a folder deleted in Drive', async () => {
    const row = await prisma.projectStorageConnection.findFirst({ where: { isPrimary: true, projectId: project.id } })
    fakeState.folders.get(row.folderIds.transmittals).trashed = true
    const res = await api(pa.token).post(`${await primaryPath(project)}/check`)
    expect(res.status).toBe(200)
    const fresh = await prisma.projectStorageConnection.findFirst({ where: { isPrimary: true, projectId: project.id } })
    expect(fresh.folderIds.transmittals).not.toBe(row.folderIds.transmittals)
    expect(fresh.rootFolderId).toBe(row.rootFolderId)
  })

  it('marks the project for reconnect when Google revoked the sign-in', async () => {
    const row = await prisma.projectStorageConnection.findFirst({ where: { isPrimary: true, projectId: project.id } })
    fakeState.revoked.add(open(row.encryptedToken))
    const res = await api(pa.token).post(`${await primaryPath(project)}/check`)
    expect(res.body.data.connections[0].status).toBe('needs_reconnect')
    await connect(project, 'fake:acct-1:drive1@example.test')
    expect((await api(pa.token).get(`/projects/${project.id}/storage`)).body.data.status).toBe('connected')
  })

  it('needs the project code to disconnect, and only the Principal Admin may', async () => {
    expect((await api(admin.token).delete(await primaryPath(project), { confirmCode: project.code })).status).toBe(403)
    expect((await api(pa.token).delete(await primaryPath(project), { confirmCode: 'WRONG' })).status).toBe(400)
    const res = await api(pa.token).delete(await primaryPath(project), { confirmCode: project.code.toLowerCase() })
    expect(res.status).toBe(200)
    expect(res.body.data.status).toBe('disconnected')
    const row = await prisma.projectStorageConnection.findFirst({ where: { isPrimary: true, projectId: project.id } })
    expect(row.encryptedToken).toBe('')
  })
})

describe('storage space', () => {
  const GB = 1024 ** 3
  let spaceProject
  beforeAll(async () => {
    spaceProject = await makeProject()
    await addMember(spaceProject, architect.user, 'architect')
    fakeState.quota = { limit: 15 * GB, usage: 2 * GB }
    await connect(spaceProject, 'fake:acct-space:space@example.test')
  })
  afterAll(() => {
    fakeState.quota = { limit: 15 * GB, usage: 0 }
  })

  it('shows the Principal Admin used and free space after connecting', async () => {
    const res = await api(pa.token).get(`/projects/${spaceProject.id}/storage`)
    expect(res.body.data.connections[0].quota).toMatchObject({ usageBytes: 2 * GB, limitBytes: 15 * GB, availableBytes: 13 * GB, level: 'ok' })
  })

  it('gives members the warning level only, never the figures', async () => {
    fakeState.quota = { limit: 15 * GB, usage: 14.5 * GB }
    await api(pa.token).post(`${await primaryPath(spaceProject)}/check`)
    const res = await api(architect.token).get(`/projects/${spaceProject.id}/storage`)
    expect(res.body.data.storageLevel).toBe('critical')
    expect(res.body.data.connections).toBeUndefined()
  })

  it('refuses an upload that does not fit, before any byte is sent', async () => {
    fakeState.quota = { limit: 15 * GB, usage: 15 * GB - 1000 }
    await api(pa.token).post(`${await primaryPath(spaceProject)}/check`)
    const structural = await prisma.discipline.findUnique({ where: { key: 'architectural' } })
    const res = await api(architect.token).post(`/projects/${spaceProject.id}/uploads`, {
      target: 'new_drawing',
      drawing: { docNumber: 'A-900', title: 'Too big', disciplineId: structural.id },
      fileName: 'plan.pdf',
      size: 5000,
    })
    expect(res.status).toBe(507)
    expect(res.body.error.code).toBe('STORAGE_FULL')
  })
})
