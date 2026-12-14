import { Router } from 'express'
import { created, noContent, ok } from '../../lib/respond.js'
import { authorize } from '../../middleware/authorize.js'
import { validate } from '../../middleware/validate.js'
import { createRoleSchema, listRolesQuery, roleIdParams, setRolePermissionsSchema, updateRoleSchema } from './roles.schema.js'
import * as service from './roles.service.js'

export const rolesRoutes = Router()

// Role names are needed wherever users or members are edited, so any of these permissions can list them.
rolesRoutes.get('/', authorize(['roles.view', 'users.view', 'projects.manage_members'], { anyProject: true }), validate({ query: listRolesQuery }), async (req, res) =>
  ok(res, await service.listRoles(req.valid.query)),
)

rolesRoutes.post('/', authorize('roles.create'), validate({ body: createRoleSchema }), async (req, res) =>
  created(res, await service.createRole(req, req.valid.body)),
)

rolesRoutes.patch('/:id', authorize('roles.edit'), validate({ params: roleIdParams, body: updateRoleSchema }), async (req, res) =>
  ok(res, await service.updateRole(req, req.valid.params.id, req.valid.body)),
)

rolesRoutes.delete('/:id', authorize('roles.delete'), validate({ params: roleIdParams }), async (req, res) => {
  await service.deleteRole(req, req.valid.params.id)
  noContent(res)
})

rolesRoutes.put(
  '/:id/permissions',
  authorize('roles.edit'),
  validate({ params: roleIdParams, body: setRolePermissionsSchema }),
  async (req, res) => ok(res, await service.setRolePermissions(req, req.valid.params.id, req.valid.body.permissionKeys)),
)
