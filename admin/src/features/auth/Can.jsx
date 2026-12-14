import { useSession } from './sessionContext'

/** Renders children only when the user holds `permission` (optionally on `projectId`). */
export default function Can({ permission, projectId, fallback = null, children }) {
  const { can } = useSession()
  return can(permission, projectId) ? children : fallback
}
