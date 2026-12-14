import { MODULES } from '../config/modules'
import { useSession } from '../features/auth/sessionContext'

/** Modules the current user may see: enabled on the Server and covered by a permission. */
export function useVisibleModules() {
  const { can, isModuleEnabled } = useSession()
  return MODULES.filter((module) => isModuleEnabled(module.key) && can(module.permission))
}
