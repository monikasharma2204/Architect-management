import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { connectStorage, discipline, newDrawing, uploadDrawing } from './drawingHelpers.js'
import { addMember, api, app, makeProject, makeUser, prisma } from './helpers.js'

let pa, admin, architect, consultant, site, outsider, project, other, structural

beforeAll(async () => {
  pa = await makeUser({ globalRole: 'principal_admin' })
  admin = await makeUser({ globalRole: 'admin' })
  architect = await makeUser()
  consultant = await makeUser()
  site = await makeUser()
  outsider = await makeUser()
  project = await makeProject()
  other = await makeProject()
  await addMember(project, architect.user, 'architect')
  await addMember(project, consultant.user, 'consultant', ['structural'])
  await addMember(project, site.user, 'site_team')
  structural = await discipline('structural')
  await connectStorage(pa, project)
})

afterAll(() => prisma.$disconnect())

const folders = (user) => api(user.token).get(`/projects/${project.id}/drawing-folders`)
const create = (user, name, target = project) => api(user.token).post(`/projects/${target.id}/drawing-folders`, { name })

describe('folders', () => {
  let folder, gfc, pending
  it('uploaders create folders; viewers and outsiders cannot', async () => {
    const res = await create(architect, '  Ground floor ')
    expect(res.status).toBe(200)
    folder = res.body.data
    expect(folder.name).toBe('Ground floor')
    expect((await create(site, 'Mine')).status).toBe(403)
    expect((await create(outsider, 'Mine')).status).toBe(403)
    expect((await folders(outsider)).status).toBe(403)
  })
  it('names are unique per project, ignoring case', async () => {
    expect((await create(admin, 'GROUND FLOOR')).status).toBe(409)
    expect((await create(admin, 'Ground floor', other)).status).toBe(200)
  })
  it('a viewer is not shown an empty folder', async () => {
    expect((await folders(site)).body.data.folders).toEqual([])
    expect((await folders(architect)).body.data.folders).toHaveLength(1)
  })
  it('an upload goes into the chosen folder, and the list filters by it', async () => {
    const inFolder = (number) => ({ ...newDrawing(number, structural), drawing: { ...newDrawing(number, structural).drawing, folderId: folder.id } })
    gfc = await uploadDrawing(architect, project, inFolder('F-1'))
    pending = await uploadDrawing(consultant, project, inFolder('F-2'))
    await uploadDrawing(architect, project, newDrawing('F-3', structural))
    const listed = async (user, folderId) => (await api(user.token).get(`/projects/${project.id}/drawings?folderId=${folderId}`)).body.data.map((d) => d.docNumber)
    expect(await listed(architect, folder.id)).toEqual(['F-1', 'F-2'])
    expect(await listed(architect, 'none')).toEqual(['F-3'])
    expect(await listed(site, folder.id)).toEqual(['F-1'])
  })
  it('counts only what each person may see', async () => {
    expect((await folders(architect)).body.data.folders[0].counts).toEqual({ all: 2, register: 1, documents: 0 })
    expect((await folders(site)).body.data.folders[0].counts).toEqual({ all: 1, register: 1, documents: 0 })
    expect((await folders(architect)).body.data.unfiled.all).toBe(1)
  })
  it('a folder of another project is refused', async () => {
    const foreign = (await create(admin, 'Elsewhere', other)).body.data
    const start = await api(architect.token).post(`/projects/${project.id}/uploads`, {
      ...newDrawing('F-4', structural), drawing: { ...newDrawing('F-4', structural).drawing, folderId: foreign.id }, size: 100, fileName: 'plan.pdf',
    })
    expect(start.status).toBe(400)
    expect((await api(architect.token).put(`/drawings/${gfc.documentId}/folder`, { folderId: foreign.id })).status).toBe(400)
  })
  it('moving: approvers and the uploader may, others may not', async () => {
    const move = (user, id, folderId) => api(user.token).put(`/drawings/${id}/folder`, { folderId })
    expect((await move(site, gfc.documentId, null)).status).toBe(403)
    expect((await move(consultant, gfc.documentId, null)).status).toBe(403)
    expect((await move(outsider, gfc.documentId, null)).status).toBe(404)
    expect((await move(consultant, pending.documentId, null)).body.data.folder).toBeNull()
    expect((await move(admin, pending.documentId, folder.id)).body.data.folder.id).toBe(folder.id)
  })
  it('only the creator or an Admin renames; deleting keeps the drawings', async () => {
    expect((await api(consultant.token).patch(`/drawing-folders/${folder.id}`, { name: 'X' })).status).toBe(403)
    expect((await api(architect.token).patch(`/drawing-folders/${folder.id}`, { name: 'Level 0' })).body.data.name).toBe('Level 0')
    expect((await api(outsider.token).delete(`/drawing-folders/${folder.id}`)).status).toBe(404)
    expect((await api(admin.token).delete(`/drawing-folders/${folder.id}`)).status).toBe(200)
    const kept = await prisma.document.findUnique({ where: { id: gfc.documentId } })
    expect(kept).toMatchObject({ status: 'active', folderId: null })
  })
})

describe('disciplines', () => {
  let added
  it('Admin adds one; it is listed and can be uploaded to', async () => {
    const res = await api(admin.token).post('/disciplines', { name: 'Solar & Energy', code: 'sol' })
    expect(res.status).toBe(200)
    added = res.body.data
    expect(added).toMatchObject({ key: 'solar_energy', code: 'SOL', isActive: true })
    const settings = await api(architect.token).get('/drawing-settings')
    expect(settings.body.data.disciplines.map((d) => d.id)).toContain(added.id)
    const upload = await uploadDrawing(architect, project, newDrawing('SOL-1', added))
    expect(upload.status).toBe('completed')
  })
  it('refuses the same name or code, and people without the permission', async () => {
    expect((await api(admin.token).post('/disciplines', { name: 'solar & energy', code: 'ZZ' })).status).toBe(409)
    expect((await api(admin.token).post('/disciplines', { name: 'Something', code: 's' })).status).toBe(409)
    expect((await api(admin.token).post('/disciplines', { name: 'Something', code: '1-2' })).status).toBe(400)
    expect((await api(architect.token).post('/disciplines', { name: 'Something', code: 'ZZ' })).status).toBe(403)
    expect((await api(architect.token).patch(`/disciplines/${added.id}`, { isActive: false })).status).toBe(403)
  })
  it('can be renamed and switched off; new uploads are then refused', async () => {
    expect((await api(admin.token).patch(`/disciplines/${added.id}`, { name: 'Solar' })).body.data).toMatchObject({ name: 'Solar', code: 'SOL' })
    expect((await api(admin.token).patch(`/disciplines/${added.id}`, { isActive: false })).body.data.isActive).toBe(false)
    await expect(uploadDrawing(architect, project, newDrawing('SOL-2', added))).rejects.toThrow()
  })
})

describe('Google Drive sign-in started from the Drawings page', () => {
  it('returns there', async () => {
    const start = await api(pa.token).post(`/projects/${other.id}/storage/google/connect`, { returnTo: 'drawings' })
    const state = new URL(start.body.data.authUrl).searchParams.get('state')
    const res = await request(app).get('/api/v1/storage/google/callback').query({ state, code: 'fake:acct-ret:ret@example.test' })
    const url = new URL(res.headers.location)
    expect([url.pathname, url.searchParams.get('storage')]).toEqual(['/drawings', 'connected'])
  })
})
