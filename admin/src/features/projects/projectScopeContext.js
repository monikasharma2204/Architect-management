import { createContext, useContext } from 'react'

export const ProjectScopeContext = createContext(null)

/** { projects, projectId, setProjectId, isLoading } — the header's project selector. */
export function useProjectScope() {
  const context = useContext(ProjectScopeContext)
  if (!context) throw new Error('useProjectScope must be used inside <ProjectScopeProvider>')
  return context
}
