import request from 'supertest'
import { createApp } from '../src/app.js'
import { prisma } from '../src/config/db.js'
import { hashPassword } from '../src/lib/password.js'
import { signAccessToken } from '../src/lib/tokens.js'

export const app = createApp()
export { prisma }

let counter = 0
const unique = () => `${Date.now().toString(36)}${(counter++).toString(36)}`

/** Creates an active user with a global role key (principal_admin, admin) or none, and returns { user, token }. */
export async function makeUser({ globalRole, name } = {}) {
  const id = unique()
  const user = await prisma.user.create({
    data: {
      name: name ?? `User ${id}`,
      email: `user-${id}@test.local`,
      status: 'active',
      passwordHash: await hashPassword('Password123'),
      ...(globalRole ? { roles: { create: { role: { connect: { key: globalRole } } } } } : {}),
    },
  })
  return { user, token: signAccessToken(user) }
}

export async function makeProject(extra = {}) {
  const id = unique()
  return prisma.project.create({ data: { code: `T-${id}`.toUpperCase(), name: `Project ${id}`, status: 'active', ...extra } })
}

/** Adds a user to a project with a project role key, and optional discipline keys ("selected" access). */
export async function addMember(project, user, roleKey, disciplineKeys) {
  const role = roleKey ? await prisma.role.findUnique({ where: { key: roleKey } }) : null
  const disciplines = disciplineKeys ? await prisma.discipline.findMany({ where: { key: { in: disciplineKeys } } }) : []
  return prisma.projectMember.create({
    data: {
      projectId: project.id,
      userId: user.id,
      roleId: role?.id ?? null,
      disciplineAccess: disciplineKeys ? 'selected' : 'all',
      disciplines: { create: disciplines.map((d) => ({ disciplineId: d.id })) },
    },
  })
}

export const api = (token) => ({
  get: (url) => request(app).get(`/api/v1${url}`).set('Authorization', `Bearer ${token}`),
  post: (url, body) => request(app).post(`/api/v1${url}`).set('Authorization', `Bearer ${token}`).send(body),
  put: (url, body) => request(app).put(`/api/v1${url}`).set('Authorization', `Bearer ${token}`).send(body),
  patch: (url, body) => request(app).patch(`/api/v1${url}`).set('Authorization', `Bearer ${token}`).send(body),
  delete: (url, body) => request(app).delete(`/api/v1${url}`).set('Authorization', `Bearer ${token}`).send(body),
})
