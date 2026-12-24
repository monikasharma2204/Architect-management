import { describe, expect, it } from 'vitest'
import {
  canDecide,
  canListRevision,
  canOpenFile,
  canSeeDocument,
  canUpload,
  canWithdraw,
  initialRevisionState,
} from '../src/modules/drawings/drawings.policy.js'
import { SYSTEM_ROLES } from '../src/config/systemRoles.js'
import { CATALOGUE, PROJECT_ONLY_PERMISSIONS } from '../src/config/catalogue.js'

// Permission sets exactly as the built-in roles are seeded.
const ALL = CATALOGUE.flatMap((m) => m.actions.map((a) => `${m.key}.${a}`))
function rolePermissions(key) {
  const def = SYSTEM_ROLES.find((r) => r.key === key)
  let keys = def.permissions === 'all' ? ALL : def.permissions
  keys = keys.filter((k) => !(def.exclude ?? []).includes(k))
  if (def.scope === 'global') keys = keys.filter((k) => !PROJECT_ONLY_PERMISSIONS.includes(k))
  return new Set(keys)
}

const STRUCT = 'disc-structural'
const PLUMB = 'disc-plumbing'
const ctx = (role, userId, disciplines = null) => ({
  userId,
  permissions: rolePermissions(role),
  allDisciplines: disciplines === null,
  disciplineIds: new Set(disciplines ?? []),
})

const pa = ctx('principal_admin', 'u-pa')
const admin = ctx('admin', 'u-admin')
const architect = ctx('architect', 'u-arch')
const client = ctx('client', 'u-client')
const consultant = ctx('consultant', 'u-cons', [STRUCT])
const otherConsultant = ctx('consultant', 'u-cons2', [STRUCT])
const site = ctx('site_team', 'u-site', [STRUCT])
const contractor = ctx('contractor', 'u-ctr', [STRUCT])
const plumbingSite = ctx('site_team', 'u-site2', [PLUMB])

const STATUSES = [
  { key: 'gfc', isGfc: true, selectableByArchitect: true },
  { key: 'for_information', selectableByArchitect: true },
  { key: 'tender', selectableByArchitect: true },
  { key: 'under_review', selectableByArchitect: true },
  { key: 'retired', selectableByArchitect: false },
]

const rev = (id, status, uploadedById = 'u-cons') => ({ id, status, uploadedById, driveFileId: `drive-${id}` })
const doc = (extra = {}) => ({
  id: 'd1',
  kind: 'drawing',
  status: 'active',
  disciplineId: STRUCT,
  currentGfcRevisionId: 'r2',
  latestIssuedRevisionId: 'r2',
  ...extra,
})

const v1 = rev('r1', 'superseded', 'u-arch')
const v2 = rev('r2', 'gfc', 'u-arch')
const v3pending = rev('r3', 'under_review', 'u-cons')
const v3rejected = rev('r3', 'rejected', 'u-cons')

describe('built-in role permissions', () => {
  it('Admin, Principal Admin and Architect can approve drawings', () => {
    expect(admin.permissions.has('drawings.approve')).toBe(true)
    expect(pa.permissions.has('drawings.approve')).toBe(true)
    expect(architect.permissions.has('drawings.approve')).toBe(true)
  })
  it('only the Architect project role uploads straight to GFC', () => {
    expect(pa.permissions.has('drawings.upload_gfc')).toBe(false)
    expect(admin.permissions.has('drawings.upload_gfc')).toBe(false)
    expect(architect.permissions.has('drawings.upload_gfc')).toBe(true)
    for (const c of [client, consultant, site, contractor]) expect(c.permissions.has('drawings.upload_gfc')).toBe(false)
  })
  it('history is Principal Admin and Admin only', () => {
    const holders = [pa, admin, architect, client, consultant, site, contractor].filter((c) => c.permissions.has('drawings.view_history'))
    expect(holders).toEqual([pa, admin])
  })
})

describe('initial state of an upload', () => {
  it('Architect upload is GFC by default', () => {
    expect(initialRevisionState(architect, 'drawing', undefined, STATUSES)).toEqual({ status: 'gfc', issueStatusKey: 'gfc' })
  })
  it('Architect may pick another permitted status', () => {
    expect(initialRevisionState(architect, 'drawing', 'tender', STATUSES)).toEqual({ status: 'issued', issueStatusKey: 'tender' })
    expect(initialRevisionState(architect, 'drawing', 'under_review', STATUSES).status).toBe('under_review')
  })
  it('Architect cannot pick a status that is not selectable', () => {
    expect(initialRevisionState(architect, 'drawing', 'retired', STATUSES)).toBeNull()
    expect(initialRevisionState(architect, 'drawing', 'made_up', STATUSES)).toBeNull()
  })
  it('Principal Admin, Admin, Client and Consultant uploads are always Under Review', () => {
    for (const c of [pa, admin, client, consultant]) {
      expect(initialRevisionState(c, 'drawing', 'gfc', STATUSES)).toEqual({ status: 'under_review', issueStatusKey: 'under_review' })
    }
  })
})

describe('uploading', () => {
  it('respects the discipline list', () => {
    expect(canUpload(consultant, 'drawing', STRUCT)).toBe(true)
    expect(canUpload(consultant, 'drawing', PLUMB)).toBe(false)
  })
  it('site team and contractors cannot upload drawings', () => {
    expect(canUpload(site, 'drawing', STRUCT)).toBe(false)
    expect(canUpload(contractor, 'drawing', STRUCT)).toBe(false)
  })
  it('Principal Admin, Admin, Architect and Client can upload', () => {
    for (const c of [pa, admin, architect, client]) expect(canUpload(c, 'drawing', PLUMB)).toBe(true)
  })
})

describe('approving', () => {
  const d = doc({ currentGfcRevisionId: null, latestIssuedRevisionId: null })
  it('only Architect, Admin and Principal Admin decide', () => {
    expect(canDecide(architect, d, v3pending)).toBe(true)
    expect(canDecide(pa, d, v3pending)).toBe(true)
    expect(canDecide(admin, d, v3pending)).toBe(true)
    for (const c of [client, consultant, site, contractor]) expect(canDecide(c, d, v3pending)).toBe(false)
  })
  it('an Architect may approve a drawing they sent for review themselves', () => {
    expect(canDecide(architect, d, rev('r9', 'under_review', 'u-arch'))).toBe(true)
  })
  it('other uploaders may not approve their own submission', () => {
    expect(canDecide(pa, d, rev('r9', 'under_review', 'u-pa'))).toBe(false)
    expect(canDecide(admin, d, rev('r9', 'under_review', 'u-admin'))).toBe(false)
  })
  it('only Under Review revisions on active drawings can be decided', () => {
    expect(canDecide(architect, d, v3rejected)).toBe(false)
    expect(canDecide(architect, { ...d, status: 'archived' }, v3pending)).toBe(false)
  })
  it('only the uploader withdraws', () => {
    expect(canWithdraw(consultant, d, v3pending)).toBe(true)
    expect(canWithdraw(otherConsultant, d, v3pending)).toBe(false)
  })
})

describe('who sees an unapproved consultant drawing', () => {
  const d = doc({ currentGfcRevisionId: null, latestIssuedRevisionId: null })
  it('Admin, Principal Admin, Architect, Client and the uploading Consultant', () => {
    for (const c of [admin, pa, architect, client]) {
      expect(canSeeDocument(c, d)).toBe(true)
      expect(canOpenFile(c, d, v3pending)).toBe(true)
    }
    expect(canSeeDocument(consultant, d, { uploadedByMe: true })).toBe(true)
    expect(canOpenFile(consultant, d, v3pending)).toBe(true)
  })
  it('not other consultants, site teams or contractors', () => {
    for (const c of [otherConsultant, site, contractor]) {
      expect(canSeeDocument(c, d)).toBe(false)
      expect(canOpenFile(c, d, v3pending)).toBe(false)
    }
  })
  it('the uploader still sees it after rejection, with the comments', () => {
    expect(canOpenFile(consultant, d, v3rejected)).toBe(true)
    expect(canListRevision(consultant, d, v3rejected)).toBe(true)
    expect(canListRevision(otherConsultant, d, v3rejected)).toBe(false)
  })
})

describe('site team and contractors', () => {
  it('see only the current GFC revision in their disciplines', () => {
    const d = doc()
    for (const c of [site, contractor]) {
      expect(canSeeDocument(c, d)).toBe(true)
      expect(canOpenFile(c, d, v2)).toBe(true)
      expect(canOpenFile(c, d, v1)).toBe(false)
      expect(canOpenFile(c, d, v3pending)).toBe(false)
    }
    expect(canSeeDocument(plumbingSite, d)).toBe(false)
    expect(canOpenFile(plumbingSite, d, v2)).toBe(false)
  })
  it('never see a non-GFC Architect issue', () => {
    const tender = rev('r4', 'issued', 'u-arch')
    const d = doc({ currentGfcRevisionId: null, latestIssuedRevisionId: 'r4' })
    expect(canSeeDocument(site, d)).toBe(false)
    expect(canOpenFile(site, d, tender)).toBe(false)
    expect(canOpenFile(client, d, tender)).toBe(true)
  })
  it('a pending revision does not replace the GFC they see', () => {
    const d = doc()
    expect(canOpenFile(site, d, v2)).toBe(true)
    expect(canListRevision(site, d, v3pending)).toBe(false)
  })
})

describe('revision history', () => {
  const d = doc()
  it('superseded files open only for Principal Admin and Admin', () => {
    expect(canOpenFile(pa, d, v1)).toBe(true)
    expect(canOpenFile(admin, d, v1)).toBe(true)
    for (const c of [architect, client, consultant, site, contractor]) expect(canOpenFile(c, d, v1)).toBe(false)
  })
  it('other users still see the version label', () => {
    for (const c of [architect, client, site, contractor]) expect(canListRevision(c, d, v1)).toBe(true)
  })
})

describe('archived and deleted documents', () => {
  it('archived files are for archive holders only', () => {
    const d = doc({ status: 'archived' })
    expect(canSeeDocument(admin, d)).toBe(true)
    expect(canOpenFile(admin, d, v2)).toBe(true)
    for (const c of [architect, client, site]) {
      expect(canSeeDocument(c, d)).toBe(false)
      expect(canOpenFile(c, d, v2)).toBe(false)
    }
  })
  it('deleted files open for nobody', () => {
    const d = doc({ status: 'deleted' })
    for (const c of [pa, admin]) expect(canOpenFile(c, d, v2)).toBe(false)
    expect(canOpenFile(pa, doc(), { ...v2, driveFileId: null })).toBe(false)
  })
})
