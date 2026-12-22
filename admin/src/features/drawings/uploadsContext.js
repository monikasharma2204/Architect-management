import { createContext, useContext } from 'react'

export const UploadsContext = createContext(null)

/** { uploads, enqueue(projectId, request, file), retry(id), cancel(id), dismiss(id) } — see UploadsProvider. */
export function useUploads() {
  const context = useContext(UploadsContext)
  if (!context) throw new Error('useUploads must be used inside <UploadsProvider>')
  return context
}
