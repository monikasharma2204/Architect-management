import { forbidden } from '../lib/httpError.js'
import { getProjectAccess, hasPermission, hasPermissionAnywhere } from '../lib/permissions.js'

/**
 * Route guard. Usage:
 *   authorize('projects.create')
 *   authorize('drawings.approve', { project: true })  // checks on the project in the request
 *   authorize(['tasks.edit', 'tasks.approve'])          // any one of these
 *
 * With { project: true } the project id is read from params.projectId, query.projectId or body.projectId,
 * and the user's project role and overrides are included. Without a project id it falls back to
 * global permissions.
 *
 *   authorize('projects.view', { anyProject: true })   // global, or on at least one of the user's projects
 * Used by cross-project lists, whose services then limit the rows to those projects.
 */
export function authorize(permission, { project = false, anyProject = false } = {}) {
  const required = Array.isArray(permission) ? permission : [permission]

  return async (req, _res, next) => {
    const projectId = project
      ? (req.params.projectId ?? req.query?.projectId ?? req.body?.projectId ?? undefined)
      : undefined

    for (const key of required) {
      if (await hasPermission(req, key, projectId)) return next()
      if (anyProject && !projectId && (await hasPermissionAnywhere(req, key))) return next()
    }
    if (projectId && (await getProjectAccess(req, projectId)).isArchived) {
      throw forbidden('This project is archived and read-only')
    }
    throw forbidden()
  }
}
