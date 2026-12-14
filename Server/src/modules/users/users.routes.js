import { Router } from 'express'
import { created, ok } from '../../lib/respond.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import {
  createUserSchema,
  listUsersQuery,
  resetPasswordSchema,
  setUserRolesSchema,
  statusChangeSchema,
  updateUserSchema,
  userIdParams,
} from './users.schema.js'
import * as service from './users.service.js'

export const usersRoutes = Router()

usersRoutes.get('/', authorize('users.view'), validate({ query: listUsersQuery }), async (req, res) => {
  const { data, meta } = await service.listUsers(req.valid.query)
  ok(res, data, meta)
})

// Small list for pickers (e.g. adding project members). Excludes deactivated accounts.
usersRoutes.get(
  '/options',
  authorize(['users.view', 'projects.manage_members'], { anyProject: true }),
  validate({ query: listUsersQuery.pick({ search: true }) }),
  async (req, res) => ok(res, await service.listUserOptions(req.valid.query)),
)

usersRoutes.post('/', authorize('users.create'), validate({ body: createUserSchema }), async (req, res) =>
  created(res, await service.createUser(req, req.valid.body)),
)

usersRoutes.get('/:id', authorize('users.view'), validate({ params: userIdParams }), async (req, res) =>
  ok(res, await service.getUser(req.valid.params.id)),
)

usersRoutes.patch('/:id', authorize('users.edit'), validate({ params: userIdParams, body: updateUserSchema }), async (req, res) =>
  ok(res, await service.updateUser(req, req.valid.params.id, req.valid.body)),
)

usersRoutes.put('/:id/roles', authorize('users.edit'), validate({ params: userIdParams, body: setUserRolesSchema }), async (req, res) =>
  ok(res, await service.setUserRoles(req, req.valid.params.id, req.valid.body.roleIds)),
)

usersRoutes.post(
  '/:id/reset-password',
  authorize('users.edit'),
  validate({ params: userIdParams, body: resetPasswordSchema }),
  async (req, res) => ok(res, await service.resetPassword(req, req.valid.params.id, req.valid.body)),
)

// Status changes: approve, suspend, reactivate, deactivate
const STATUS_ROUTES = {
  approve: 'users.approve',
  suspend: 'users.suspend',
  reactivate: ['users.suspend', 'users.deactivate'],
  deactivate: 'users.deactivate',
}
for (const [transition, permission] of Object.entries(STATUS_ROUTES)) {
  usersRoutes.post(
    `/:id/${transition}`,
    authorize(permission),
    validate({ params: userIdParams, body: statusChangeSchema }),
    async (req, res) => ok(res, await service.changeStatus(req, req.valid.params.id, transition, req.valid.body)),
  )
}
