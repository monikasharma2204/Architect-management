import { useMemo } from 'react'
import { useAsync } from '../../hooks/useAsync'
import { useLocalStorage } from '../../hooks/useLocalStorage'
import { listProjects } from '../../services/projects.service'
import { ProjectScopeContext } from './projectScopeContext'

export default function ProjectScopeProvider({ children }) {
  const projects = useAsync(listProjects)
  const [storedId, setProjectId] = useLocalStorage('admin.projectId', 'all')

  const value = useMemo(() => {
    const list = projects.data ?? []
    // Fall back to "all" if the stored project no longer exists or is not visible to this user.
    const projectId = storedId === 'all' || list.some((p) => p.id === storedId) || !projects.data ? storedId : 'all'
    return { projects: list, projectId, setProjectId, isLoading: projects.isLoading, error: projects.error, reload: projects.reload }
  }, [projects.data, projects.isLoading, projects.error, projects.reload, storedId, setProjectId])

  return <ProjectScopeContext.Provider value={value}>{children}</ProjectScopeContext.Provider>
}
