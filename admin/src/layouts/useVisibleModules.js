import { MODULES } from '../config/modules'
import { useSession } from '../features/auth/sessionContext'

/** Modules the current user may see: enabled on the Server, allowed for them, and finished (outside the Admin portal). */
export function useVisibleModules() {
  const { portal, attendance, can, isModuleEnabled } = useSession()
  return MODULES.filter(
    (module) =>
      isModuleEnabled(module.module ?? module.key) &&
      (module.selfService ? attendance.eligible : can(module.permission)) &&
      (portal === 'admin' || module.ready),
  )
}
