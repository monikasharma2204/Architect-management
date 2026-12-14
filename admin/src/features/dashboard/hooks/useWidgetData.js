import { useAsync } from '../../../hooks/useAsync'
import { useProjectScope } from '../../projects/projectScopeContext'

/** Loads a widget's data for the project chosen in the header, reloading when it changes. */
export function useWidgetData(loader) {
  const { projectId } = useProjectScope()
  return useAsync(() => loader(projectId), projectId)
}
