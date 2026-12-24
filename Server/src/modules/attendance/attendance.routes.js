import { Router } from 'express'
import { created, noContent, ok } from '../../lib/respond.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import * as admin from './attendance.admin.service.js'
import * as policies from './attendance.policies.js'
import * as self from './attendance.self.service.js'
import { approveSchema, checkInSchema, correctionSchema, correctionsQuery, historyQuery, idParams, listQuery, policySchema, projectParams, rejectSchema } from './attendance.schema.js'

export const attendanceRoutes = Router()

// Own attendance. The service works only on the signed-in person and checks that attendance is on for them.
attendanceRoutes.get('/me', async (req, res) => ok(res, await self.getToday(req)))
attendanceRoutes.post('/me/check-in', validate({ body: checkInSchema }), async (req, res) => ok(res, await self.checkIn(req, req.valid.body)))
attendanceRoutes.post('/me/check-out', async (req, res) => ok(res, await self.checkOut(req)))
attendanceRoutes.get('/me/history', validate({ query: historyQuery }), async (req, res) => ok(res, await self.getHistory(req, req.valid.query)))
attendanceRoutes.post('/me/corrections', validate({ body: correctionSchema }), async (req, res) => created(res, await self.requestCorrection(req, req.valid.body)))

// Employees' attendance, limited to the projects the person may see.
attendanceRoutes.get('/', authorize('manpower.attendance_view', { anyProject: true }), validate({ query: listQuery }), async (req, res) => {
  const { data, meta } = await admin.listDay(req, req.valid.query)
  ok(res, data, meta)
})
attendanceRoutes.get('/corrections', authorize('manpower.attendance_manage', { anyProject: true }), validate({ query: correctionsQuery }), async (req, res) => {
  const { data, meta } = await admin.listCorrections(req, req.valid.query)
  ok(res, data, meta)
})
attendanceRoutes.post('/corrections/:id/approve', validate({ params: idParams, body: approveSchema }), async (req, res) => {
  await admin.decideCorrection(req, req.valid.params.id, true, req.valid.body.note)
  noContent(res)
})
attendanceRoutes.post('/corrections/:id/reject', validate({ params: idParams, body: rejectSchema }), async (req, res) => {
  await admin.decideCorrection(req, req.valid.params.id, false, req.valid.body.note)
  noContent(res)
})

// Working hours
attendanceRoutes.get('/policies', authorize('manpower.settings', { anyProject: true }), async (req, res) => ok(res, await policies.listPolicies(req)))
attendanceRoutes.put('/policies/default', authorize('manpower.settings'), validate({ body: policySchema }), async (req, res) =>
  ok(res, await policies.saveDefaultPolicy(req, req.valid.body)),
)
attendanceRoutes.put('/policies/projects/:projectId', authorize('manpower.settings', { project: true }), validate({ params: projectParams, body: policySchema }), async (req, res) =>
  ok(res, await policies.saveProjectPolicy(req, req.valid.params.projectId, req.valid.body)),
)
attendanceRoutes.delete('/policies/projects/:projectId', authorize('manpower.settings', { project: true }), validate({ params: projectParams }), async (req, res) => {
  await policies.clearProjectPolicy(req, req.valid.params.projectId)
  noContent(res)
})
