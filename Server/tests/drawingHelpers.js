import request from 'supertest'
import { api, app, prisma } from './helpers.js'

const KB = 1024
export const pdf = (size = 64 * KB) => Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(size - 9, 7)])

/** Connects a project to the fake Google Drive as the given Principal Admin. */
export async function connectStorage(pa, project) {
  const start = await api(pa.token).post(`/projects/${project.id}/storage/google/connect`)
  const state = new URL(start.body.data.authUrl).searchParams.get('state')
  await request(app).get('/api/v1/storage/google/callback').query({ state, code: `fake:acct-${project.id}:drive@example.test` })
}

export const newDrawing = (number, discipline, extra = {}) => ({
  target: 'new_drawing',
  drawing: { docNumber: number, title: `Drawing ${number}`, disciplineId: discipline.id },
  ...extra,
})

/** Uploads in one chunk and completes. Returns the complete response's data (or throws with the error). */
export async function uploadDrawing(user, project, body, data = pdf()) {
  const start = await api(user.token).post(`/projects/${project.id}/uploads`, { size: data.length, fileName: 'plan.pdf', ...body })
  if (start.status !== 200) throw Object.assign(new Error(start.body.error?.code), { response: start })
  const { uploadId } = start.body.data
  await request(app)
    .put(`/api/v1/uploads/${uploadId}`)
    .set('Authorization', `Bearer ${user.token}`)
    .set('Content-Type', 'application/octet-stream')
    .set('Content-Range', `bytes 0-${data.length - 1}/${data.length}`)
    .send(data)
  const complete = await api(user.token).post(`/uploads/${uploadId}/complete`)
  if (complete.status !== 200) throw Object.assign(new Error(complete.body.error?.code), { response: complete })
  return complete.body.data
}

export const discipline = (key) => prisma.discipline.findUnique({ where: { key } })
