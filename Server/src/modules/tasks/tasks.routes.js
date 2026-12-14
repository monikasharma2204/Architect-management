import { Router } from 'express'
import { created, ok } from '../../lib/respond.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import { createTaskSchema, listTasksQuery, projectParams, taskParams, updateTaskSchema } from './tasks.schema.js'
import * as service from './tasks.service.js'

export const tasksRoutes = Router()

tasksRoutes.get(
  '/projects/:projectId/tasks',
  authorize('tasks.view', { project: true }),
  validate({ params: projectParams, query: listTasksQuery }),
  async (req, res) => {
    const { data, meta } = await service.listTasks(req.valid.params.projectId, req.valid.query)
    ok(res, data, meta)
  },
)

tasksRoutes.post(
  '/projects/:projectId/tasks',
  authorize('tasks.create', { project: true }),
  validate({ params: projectParams, body: createTaskSchema }),
  async (req, res) => created(res, await service.createTask(req, req.valid.params.projectId, req.valid.body)),
)

// Permission is checked against the task's own project inside the service.
tasksRoutes.patch('/tasks/:id', validate({ params: taskParams, body: updateTaskSchema }), async (req, res) =>
  ok(res, await service.updateTask(req, req.valid.params.id, req.valid.body)),
)
