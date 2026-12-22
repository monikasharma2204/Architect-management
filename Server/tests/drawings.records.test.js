import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { fakeState } from '../src/integrations/storage/fakeStorage.js'
import { connectStorage, discipline, newDrawing, uploadDrawing } from './drawingHelpers.js'
import { addMember, api, makeProject, makeUser, prisma } from './helpers.js'

/** Register filters, other documents, archive / Move to Trash / recover, and transmittals. */
let pa, admin, architect, consultant, client, site, outsider, project, structural, architectural

beforeAll(async () => {
  pa = await makeUser({ globalRole: 'principal_admin' })
  admin = await makeUser({ globalRole: 'admin' })
  architect = await makeUser()
  consultant = await makeUser()
  client = await makeUser()
  site = await makeUser()
  outsider = await makeUser()
  project = await makeProject()
  await addMember(project, architect.user, 'architect')
  await addMember(project, consultant.user, 'consultant', ['structural'])
  await addMember(project, client.user, 'client')
  await addMember(project, site.user, 'site_team')
  structural = await discipline('structural')
  architectural = await discipline('architectural')
  await connectStorage(pa, project)
})

afterAll(() => prisma.$disconnect())

const register = (user, query = '') => api(user.token).get(`/projects/${project.id}/drawings${query}`)
const numbers = (res) => res.body.data.map((d) => d.docNumber).sort()

describe('register filters', () => {
  beforeAll(async () => {
    await uploadDrawing(architect, project, newDrawing('A-101', architectural, { drawing: { docNumber: 'A-101', title: 'Ground plan', disciplineId: architectural.id, level: 'Ground' } }))
    await uploadDrawing(architect, project, newDrawing('A-102', architectural, { issueStatusKey: 'preliminary' }))
    await uploadDrawing(consultant, project, newDrawing('S-201', structural))
  })

  it('Register shows only drawings with a current GFC; All shows the rest to reviewers', async () => {
    expect(numbers(await register(architect, '?scope=register'))).toEqual(['A-101'])
    expect(numbers(await register(architect, '?scope=all'))).toEqual(['A-101', 'A-102', 'S-201'])
  })

  it('filters by floor, classification and approval status', async () => {
    expect(numbers(await register(architect, '?level=ground'))).toEqual(['A-101'])
    expect(numbers(await register(architect, '?classification=preliminary'))).toEqual(['A-102'])
    expect(numbers(await register(architect, '?approval=under_review'))).toEqual(['S-201'])
    expect(numbers(await register(architect, '?approval=gfc'))).toEqual(['A-101'])
    expect((await register(architect)).body.meta.levels).toEqual(['Ground'])
  })

  it('site team cannot use filters to discover work in progress', async () => {
    expect(numbers(await register(site, '?scope=all'))).toEqual(['A-101'])
    expect(numbers(await register(site, '?approval=under_review'))).toEqual([])
    expect(numbers(await register(site, '?classification=preliminary'))).toEqual([])
  })

  it('overview figures count only what the person may see', async () => {
    const forArchitect = (await api(architect.token).get(`/projects/${project.id}/drawings/stats`)).body.data
    expect(forArchitect).toMatchObject({ total: 3, gfc: 1, waiting: 1 })
    const forSite = (await api(site.token).get(`/projects/${project.id}/drawings/stats`)).body.data
    expect(forSite).toMatchObject({ total: 1, gfc: 1, waiting: null, archived: null })
    expect((await api(outsider.token).get(`/projects/${project.id}/drawings/stats`)).status).toBe(403)
  })
})

describe('other documents', () => {
  let instruction
  it('uploads a site instruction linked to a drawing, without a GFC classification', async () => {
    const drawing = await prisma.document.findFirst({ where: { projectId: project.id, docNumber: 'A-101' } })
    const res = await uploadDrawing(architect, project, {
      target: 'new_document',
      document: { title: 'Shift column C4', category: 'site_instruction', docNumber: 'SI-001', linkedDocumentId: drawing.id },
    })
    instruction = await prisma.document.findUnique({ where: { id: res.documentId }, include: { latestIssuedRevision: true } })
    expect(instruction).toMatchObject({ kind: 'document', category: 'site_instruction', linkedDocumentId: drawing.id })
    expect(instruction.latestIssuedRevision).toMatchObject({ status: 'issued', issueStatusId: null, revisionLabel: 'V1' })
    const file = fakeState.files.get(instruction.latestIssuedRevision.driveFileId)
    const connection = await prisma.projectStorageConnection.findUnique({ where: { projectId: project.id } })
    expect(file.parentId).toBe(connection.folderIds.documents)
  })

  it('a new version of a document becomes V2', async () => {
    const res = await uploadDrawing(architect, project, { target: 'new_revision', documentId: instruction.id })
    expect(res.revisionLabel).toBe('V2')
  })

  it('lists documents by type; people outside the project are refused', async () => {
    const res = await api(client.token).get(`/projects/${project.id}/documents?category=site_instruction`)
    expect(res.status).toBe(200)
    expect(res.body.data.map((d) => d.docNumber)).toEqual(['SI-001'])
    expect(res.body.data[0].current.revisionLabel).toBe('V2')
    expect((await api(outsider.token).get(`/projects/${project.id}/documents`)).status).toBe(403)
  })

  it('refuses a document type that does not exist', async () => {
    const res = await api(architect.token).post(`/projects/${project.id}/uploads`, { target: 'new_document', document: { title: 'X', category: 'gfc' }, fileName: 'a.pdf', size: 100 })
    expect(res.status).toBe(400)
  })
})

describe('archive, Move to Trash and recover', () => {
  let drawing, files
  beforeAll(async () => {
    const res = await uploadDrawing(architect, project, newDrawing('A-300', architectural))
    await uploadDrawing(architect, project, { target: 'new_revision', documentId: res.documentId })
    drawing = await prisma.document.findUnique({ where: { id: res.documentId } })
    files = (await prisma.documentRevision.findMany({ where: { documentId: drawing.id } })).map((r) => r.driveFileId)
  })
  const act = (user, action, body = {}) => api(user.token).post(`/drawings/${drawing.id}/${action}`, body)

  it('only archive holders may archive; a GFC drawing needs confirmation', async () => {
    expect((await act(architect, 'archive')).status).toBe(403)
    expect((await act(site, 'archive')).status).toBe(403)
    const unconfirmed = await act(admin, 'archive', { reason: 'Replaced by A-301' })
    expect(unconfirmed.status).toBe(409)
    expect(unconfirmed.body.error.code).toBe('CONFIRM_GFC')
    const res = await act(admin, 'archive', { reason: 'Replaced by A-301', confirmGfc: true })
    expect(res.status).toBe(200)
    expect(res.body.data).toMatchObject({ status: 'archived', actions: { restore: true, delete: true } })
  })

  it('hides archived drawings and their files from everyone else', async () => {
    expect(numbers(await register(site))).not.toContain('A-300')
    expect((await api(site.token).get(`/drawings/${drawing.id}`)).status).toBe(404)
    const gfc = await prisma.documentRevision.findFirst({ where: { documentId: drawing.id, status: 'gfc' } })
    expect((await api(site.token).post(`/revisions/${gfc.id}/file-ticket`, {})).status).toBe(404)
    const archived = await api(admin.token).get(`/projects/${project.id}/drawings/archive`)
    expect(archived.body.data.map((d) => d.docNumber)).toContain('A-300')
  })

  it('refuses Move to Trash without a reason or with the wrong number', async () => {
    expect((await act(pa, 'trash', { reason: 'short', confirmText: 'A-300' })).status).toBe(400)
    expect((await act(pa, 'trash', { reason: 'No longer needed on this project', confirmText: 'A-999' })).status).toBe(400)
  })

  it('moves every version’s file to the Drive Trash and keeps the record', async () => {
    const res = await act(pa, 'trash', { reason: 'No longer needed on this project', confirmText: 'a-300' })
    expect(res.status).toBe(200)
    expect(res.body.data.status).toBe('deleted')
    expect(new Date(res.body.data.recoverableUntil).getTime()).toBeGreaterThan(Date.now() + 29 * 24 * 3600 * 1000)
    for (const id of files) expect(fakeState.files.get(id).trashed).toBe(true)
    const revisions = await prisma.documentRevision.findMany({ where: { documentId: drawing.id } })
    expect(revisions.every((r) => r.fileTrashedAt && r.driveFileId)).toBe(true)
    const log = await prisma.activityLog.findFirst({ where: { entityId: drawing.id, action: 'drawing.trashed' } })
    expect(log.summary).toContain('No longer needed')
    const trash = await api(pa.token).get(`/projects/${project.id}/drawings/archive?status=deleted`)
    expect(trash.body.data.map((d) => d.docNumber)).toEqual(['A-300'])
  })

  it('recovers from the Trash back to archived, reporting files Google no longer has', async () => {
    fakeState.files.get(files[0]).purged = true
    const res = await act(admin, 'recover')
    expect(res.status).toBe(200)
    expect(res.body.data).toMatchObject({ status: 'archived', filesRecovered: 1, filesGone: 1 })
    expect(fakeState.files.get(files[1]).trashed).toBe(false)
    const gone = await prisma.documentRevision.findFirst({ where: { driveFileId: files[0] } })
    expect(gone.fileGoneAt).not.toBeNull()
  })

  it('restores to active', async () => {
    const res = await act(admin, 'restore')
    expect(res.body.data.status).toBe('active')
    expect(numbers(await register(site))).toContain('A-300')
  })

  it('an active drawing cannot go straight to the Trash', async () => {
    expect((await act(pa, 'trash', { reason: 'Trying to skip archive', confirmText: 'A-300' })).status).toBe(400)
  })

  it('nothing is archived while a version waits for review', async () => {
    const res = await uploadDrawing(consultant, project, newDrawing('S-400', structural))
    const pending = await api(pa.token).post(`/drawings/${res.documentId}/archive`, {})
    expect(pending.status).toBe(409)
    expect(pending.body.error.code).toBe('REVIEW_PENDING')
  })
})

describe('transmittals', () => {
  let a101, transmittal
  beforeAll(async () => {
    a101 = await prisma.document.findFirst({ where: { projectId: project.id, docNumber: 'A-101' } })
  })

  it('sends the exact current GFC version and numbers it on issue', async () => {
    const res = await api(architect.token).post(`/projects/${project.id}/transmittals`, {
      subject: 'Ground floor GFC set',
      purpose: 'for_construction',
      items: [{ documentId: a101.id }],
      recipients: [{ userId: site.user.id }, { name: 'R. Kumar', company: 'Kumar Builders' }],
      issue: true,
    })
    expect(res.status).toBe(200)
    transmittal = res.body.data
    expect(transmittal.number).toBe(`TR-${project.code}-0001`)
    expect(transmittal.items[0].revision).toMatchObject({ id: a101.currentGfcRevisionId, isCurrentGfc: true })
  })

  it('refuses a drawing without GFC for construction, and non-members as recipients', async () => {
    const a102 = await prisma.document.findFirst({ where: { projectId: project.id, docNumber: 'A-102' } })
    const noGfc = await api(architect.token).post(`/projects/${project.id}/transmittals`, { subject: 'Test', purpose: 'for_construction', items: [{ documentId: a102.id }], recipients: [{ name: 'Someone' }] })
    expect(noGfc.status).toBe(400)
    const stranger = await api(architect.token).post(`/projects/${project.id}/transmittals`, { subject: 'Test', purpose: 'for_construction', items: [{ documentId: a101.id }], recipients: [{ userId: outsider.user.id }] })
    expect(stranger.status).toBe(400)
  })

  it('recipients see and acknowledge it; others on the site team do not see it', async () => {
    const list = await api(site.token).get(`/projects/${project.id}/transmittals`)
    expect(list.body.data.map((t) => t.number)).toEqual([transmittal.number])
    const ack = await api(site.token).post(`/transmittals/${transmittal.id}/acknowledge`)
    expect(ack.body.data.recipients.find((r) => r.user?.id === site.user.id).acknowledgedAt).toBeTruthy()
    expect((await api(consultant.token).get(`/transmittals/${transmittal.id}`)).status).toBe(404)
    expect((await api(consultant.token).post(`/projects/${project.id}/transmittals`, { subject: 'Record set', purpose: 'for_record', items: [{ documentId: a101.id }], recipients: [{ name: 'Y Y' }] })).status).toBe(403)
  })

  it('a transmitted drawing cannot be moved to the Trash', async () => {
    await api(pa.token).post(`/drawings/${a101.id}/archive`, { confirmGfc: true })
    const res = await api(pa.token).post(`/drawings/${a101.id}/trash`, { reason: 'Clearing old drawings', confirmText: 'A-101' })
    expect(res.status).toBe(409)
    expect(res.body.error.code).toBe('IN_TRANSMITTAL')
    await api(pa.token).post(`/drawings/${a101.id}/restore`)
  })
})
