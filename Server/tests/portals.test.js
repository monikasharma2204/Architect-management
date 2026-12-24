import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { signAccessToken } from '../src/lib/tokens.js'
import { addMember, api, app, makeProject, makeUser, prisma } from './helpers.js'

const PORTALS = ['admin', 'architect', 'client', 'site_team', 'contractor']
const people = {}
let project, other, pa

const login = (user, portal, password = 'Password123') => request(app).post('/api/v1/auth/login').send({ identifier: user.email, password, ...(portal ? { portal } : {}) })
const me = async (token) => (await api(token).get('/me')).body.data

beforeAll(async () => {
  project = await makeProject()
  other = await makeProject()
  pa = await makeUser({ globalRole: 'principal_admin' })
  people.admin = await makeUser({ globalRole: 'admin' })
  for (const key of PORTALS.slice(1)) {
    people[key] = await makeUser()
    await addMember(project, people[key].user, key)
  }
})
afterAll(() => prisma.$disconnect())

describe('the five login portals', () => {
  it.each(PORTALS)('%s signs in on its own login and gets its own portal', async (portal) => {
    const res = await login(people[portal].user, portal)
    expect(res.status).toBe(200)
    const session = await me(res.body.data.accessToken)
    expect(session).toMatchObject({ portal, portals: [portal] })
  })

  it('the portal survives a refresh of the session', async () => {
    const res = await login(people.site_team.user, 'site_team')
    const refreshed = await request(app).post('/api/v1/auth/refresh').set('Cookie', res.headers['set-cookie'])
    expect((await me(refreshed.body.data.accessToken)).portal).toBe('site_team')
  })

  it('refuses an account on another login and says which one to use', async () => {
    const res = await login(people.contractor.user, 'admin')
    expect(res.status).toBe(403)
    expect(res.body.error).toMatchObject({ code: 'WRONG_PORTAL', details: { portals: ['contractor'] } })
    expect(res.headers['set-cookie']).toBeUndefined()
  })

  it('a wrong password never reveals the portal', async () => {
    const res = await login(people.client.user, 'admin', 'WrongPassword1')
    expect(res.status).toBe(401)
    expect(res.body.error.code).toBe('UNAUTHORIZED')
  })

  it('a password is always required', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ identifier: people.client.user.email, portal: 'client' })
    expect(res.status).toBe(400)
  })

  it('someone on no project is told to ask the administrator', async () => {
    const nobody = await makeUser()
    expect((await login(nobody.user, 'site_team')).body.error.code).toBe('NO_PORTAL')
  })

  it('a portal claimed in a token is ignored when the account does not belong to it', async () => {
    expect((await me(signAccessToken(people.contractor.user, 'admin'))).portal).toBe('contractor')
  })

  it('someone with two project roles can use both logins', async () => {
    const both = await makeUser()
    await addMember(project, both.user, 'architect')
    await addMember(other, both.user, 'contractor')
    const session = await me(signAccessToken(both.user, 'contractor'))
    expect(session).toMatchObject({ portal: 'contractor', portals: ['architect', 'contractor'] })
  })

  it('custom roles choose their portal; a Site Engineer opens the Site Team portal', async () => {
    const role = await api(pa.token).post('/roles', { name: `Site Engineer ${Date.now()}`, scope: 'project', permissionKeys: ['projects.view'] })
    expect(role.body.data.portal).toBe('site_team')
    const moved = await api(pa.token).patch(`/roles/${role.body.data.id}`, { portal: 'architect' })
    expect(moved.body.data.portal).toBe('architect')
    const builtIn = await prisma.role.findUnique({ where: { key: 'contractor' } })
    expect((await api(pa.token).patch(`/roles/${builtIn.id}`, { portal: 'admin' })).status).toBe(400)
  })
})

describe('access behind each portal', () => {
  it.each(PORTALS.slice(1))('%s cannot reach administration or other projects', async (portal) => {
    const as = api(people[portal].token)
    for (const url of ['/users', '/roles', '/audit-logs', '/attendance', '/attendance/corrections', '/attendance/policies']) {
      expect([url, (await as.get(url)).status]).toEqual([url, 403])
    }
    expect((await as.get('/projects')).body.data.map((p) => p.id)).toEqual([project.id])
    expect((await as.get(`/projects/${other.id}`)).status).toBeGreaterThanOrEqual(403)
    expect((await as.get(`/projects/${other.id}/drawings`)).status).toBeGreaterThanOrEqual(403)
  })

  it('a contractor can only read', async () => {
    const session = await me(people.contractor.token)
    const keys = session.projectPermissions[project.id]
    expect(session.permissions).toEqual([])
    expect(keys.length).toBeGreaterThan(0)
    expect(keys.every((key) => key.endsWith('.view'))).toBe(true)
    const as = api(people.contractor.token)
    expect((await as.post(`/projects/${project.id}/issues`, { title: 'Crack in wall' })).status).toBe(403)
    expect((await as.post(`/projects/${project.id}/tasks`, { title: 'Plaster' })).status).toBe(403)
    expect((await as.patch(`/projects/${project.id}`, { name: 'Mine now' })).status).toBe(403)
    const task = await prisma.task.create({ data: { projectId: project.id, title: 'Tiles' } })
    expect((await as.patch(`/tasks/${task.id}`, { title: 'Changed' })).status).toBeGreaterThanOrEqual(403)
  })

  it('team e-mail addresses are only for people who manage the team', async () => {
    const forClient = (await api(people.client.token).get(`/projects/${project.id}/members`)).body.data
    expect(forClient.length).toBe(5)
    expect(forClient.every((m) => m.user.email === null && m.overrides.length === 0)).toBe(true)
    const forAdmin = (await api(people.admin.token).get(`/projects/${project.id}/members`)).body.data
    expect(forAdmin.every((m) => m.user.email)).toBe(true)
  })
})
